/**
 * HLcam Multi-Lens Hardware Camera Manager & Cinema Video Servo Zoom Engine
 *
 * - Zoom range: 0.6x to 10.0x (logarithmic perceptual slider + focal stops + pinch)
 * - Hardware lens switching:
 *    * 0.6x .. <1.0x  -> Physical ULTRAWIDE camera (~13mm eq)
 *    * 1.0x .. 5.0x   -> Physical MAIN WIDE camera (~24mm eq)
 *    * >5.0x .. 10.0x -> Physical TELEPHOTO / PERISCOPE camera (~70-120mm eq)
 * - Supports BOTH Android Logical Multi-Camera hardware CONTROL_ZOOM_RATIO constraints
 *   AND distinct physical rear videoinput deviceId stream switching with GPU crossfade!
 * - Video Mode Servo Power-Zoom: Independent Zoom Speed & Zoom Smoothness controls.
 */
(function (global) {
  'use strict';

  const MIN_ZOOM = 0.6;
  const MAX_ZOOM = 10.0;
  const LOG_RATIO = Math.log(MAX_ZOOM / MIN_ZOOM);

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  class CameraManager {
    constructor(videoElem, onLensWillSwitch) {
      this.video = videoElem;
      this.onLensWillSwitch = onLensWillSwitch || (() => {});

      this.facing = 'environment'; // 'environment' | 'user'
      this.captureMode = 'photo';  // 'photo' | 'video'

      // Target vs live rendered zoom (0.6x .. 10.0x)
      this.targetZoom = 1.0;
      this.currentZoom = 1.0;
      this.logZoomVel = 0.0;

      // Video Mode user-configurable Servo Zoom Speed & Smoothness
      // Speed: 0.25 (ultra-slow dolly crawl) .. 5.0 (instant whip zoom) octaves/sec
      this.videoZoomSpeed = parseFloat(localStorage.getItem('hlcam_vid_zspeed') || '1.4') || 1.4;
      // Smoothness: 0 (crisp linear) .. 100 (velvet cinema S-curve inertia)
      this.videoZoomSmoothness = parseFloat(localStorage.getItem('hlcam_vid_zsmooth') || '72') || 72;
      this.rockerDirection = 0; // -1 (W), 0, +1 (T) continuous servo rocker

      // Hardware lens inventory
      this.nativeLenses = [];
      this.rearDevices = {
        ultrawide: null, // { deviceId, label, baseZoom: 0.6, eq35mm: 13 }
        wide: null,      // { deviceId, label, baseZoom: 1.0, eq35mm: 24 }
        telephoto: null  // { deviceId, label, baseZoom: 5.0, eq35mm: 115 }
      };
      this.frontDevice = null;

      this.activeLensRole = 'wide'; // 'ultrawide' | 'wide' | 'telephoto' | 'front'
      this.activeStream = null;
      this.activeTrack = null;
      this.hwZoomRange = null;      // { min, max } if logical camera supports hardware zoom
      this.hwZoomApplied = 1.0;
      this.switchingStream = false;
      this.pendingLensRole = null;

      // Synthetic camera sensor fallback (used in web preview / environments without physical camera)
      this.usingSyntheticFeed = false;
      this.synthCanvas = document.createElement('canvas');
      this.synthCanvas.width = 1600;
      this.synthCanvas.height = 1200; // 4:3 open-gate sensor aspect!
      this.synthCtx = this.synthCanvas.getContext('2d', { alpha: false });
      this.synthTime = 0;

      this.lastStepMs = performance.now();
    }

    static sliderToZoom(t) {
      const clamped = clamp(t, 0, 1);
      return MIN_ZOOM * Math.exp(LOG_RATIO * clamped);
    }

    static zoomToSlider(z) {
      const clamped = clamp(z, MIN_ZOOM, MAX_ZOOM);
      return Math.log(clamped / MIN_ZOOM) / LOG_RATIO;
    }

    setCaptureMode(mode) {
      this.captureMode = mode === 'video' ? 'video' : 'photo';
    }

    setTargetZoom(z) {
      this.targetZoom = clamp(z, MIN_ZOOM, MAX_ZOOM);
    }

    setRockerDirection(dir) {
      this.rockerDirection = dir; // -1, 0, +1
    }

    setVideoZoomSpeed(speed) {
      this.videoZoomSpeed = clamp(speed, 0.25, 5.0);
      localStorage.setItem('hlcam_vid_zspeed', String(this.videoZoomSpeed));
    }

    setVideoZoomSmoothness(smoothPct) {
      this.videoZoomSmoothness = clamp(smoothPct, 0, 100);
      localStorage.setItem('hlcam_vid_zsmooth', String(this.videoZoomSmoothness));
    }

    _loadNativeLensMetadata() {
      this.nativeLenses = [];
      try {
        if (global.HLNative && typeof global.HLNative.getCameraLensesJson === 'function') {
          const raw = global.HLNative.getCameraLensesJson();
          if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
              this.nativeLenses = parsed;
            }
          }
        }
      } catch (e) {
        console.warn('Native Camera2 lens query skipped:', e);
      }
    }

    async discoverLenses() {
      this._loadNativeLensMetadata();
      if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) {
        return;
      }
      try {
        const all = await navigator.mediaDevices.enumerateDevices();
        const videos = all.filter(d => d.kind === 'videoinput');
        if (!videos.length) return;

        const frontList = [];
        const backList = [];

        for (const dev of videos) {
          const lbl = (dev.label || '').toLowerCase();
          if (lbl.includes('front') || lbl.includes('user') || lbl.includes('selfie') || lbl.includes('facing front')) {
            frontList.push(dev);
          } else {
            backList.push(dev);
          }
        }

        if (frontList.length) {
          this.frontDevice = { deviceId: frontList[0].deviceId, label: frontList[0].label || 'Front Camera', baseZoom: 1.0, eq35mm: 24 };
        } else if (videos.length > 1) {
          this.frontDevice = { deviceId: videos[1].deviceId, label: videos[1].label || 'Front Camera', baseZoom: 1.0, eq35mm: 24 };
        }

        // Correlate rear WebRTC devices with Native Android Camera2 focal-length metadata + OEM labels
        const nativeBack = this.nativeLenses.filter(l => l.facing === 'back');
        let mainEq35 = 24;
        const mainNative = nativeBack.find(l => l.eq35mm >= 20 && l.eq35mm <= 32) || nativeBack[0];
        if (mainNative && mainNative.eq35mm > 0) mainEq35 = mainNative.eq35mm;

        // Default primary rear camera -> Main Wide (1.0x)
        if (backList.length > 0) {
          this.rearDevices.wide = {
            deviceId: backList[0].deviceId,
            label: backList[0].label || 'Main Wide',
            baseZoom: 1.0,
            eq35mm: Math.round(mainEq35)
          };
        }

        // Inspect all rear devices by label keywords & native Camera2 index/ID matching
        for (let i = 0; i < backList.length; i++) {
          const dev = backList[i];
          const lbl = (dev.label || '').toLowerCase();

          // Extract camera2 numeric ID from Chromium label e.g. "camera2 2, facing back"
          const idMatch = lbl.match(/camera2?\s+(\d+)/);
          let matchedNative = null;
          if (idMatch && nativeBack.length) {
            matchedNative = this.nativeLenses.find(n => String(n.id) === idMatch[1]);
          } else if (i < nativeBack.length) {
            matchedNative = nativeBack[i];
          }

          const eq35 = (matchedNative && matchedNative.eq35mm > 0) ? matchedNative.eq35mm : 0;

          const isUltraByLabel = /ultra|0\.5|0\.6|uw|wide-angle|super\s*wide/.test(lbl);
          const isTeleByLabel = /tele|periscope|zoom|5x|3x/.test(lbl);

          if (isUltraByLabel || (eq35 > 0 && eq35 < 19.5)) {
            const baseZ = eq35 > 0 ? clamp(eq35 / mainEq35, 0.5, 0.75) : 0.6;
            this.rearDevices.ultrawide = {
              deviceId: dev.deviceId,
              label: dev.label || 'Ultrawide',
              baseZoom: Number(baseZ.toFixed(2)),
              eq35mm: Math.round(eq35 || 13)
            };
          } else if (isTeleByLabel || eq35 >= 46) {
            const baseZ = eq35 > 0 ? clamp(eq35 / mainEq35, 2.5, 6.0) : 5.0;
            // Prefer the longest focal length telephoto (e.g. 5x periscope over 3x) for >5.0x!
            if (!this.rearDevices.telephoto || (eq35 > this.rearDevices.telephoto.eq35mm)) {
              this.rearDevices.telephoto = {
                deviceId: dev.deviceId,
                label: dev.label || 'Telephoto',
                baseZoom: Number(baseZ.toFixed(2)),
                eq35mm: Math.round(eq35 || 115)
              };
            }
          } else if (i === 0 || (eq35 >= 19.5 && eq35 < 46)) {
            this.rearDevices.wide = {
              deviceId: dev.deviceId,
              label: dev.label || 'Main Wide',
              baseZoom: 1.0,
              eq35mm: Math.round(eq35 || 24)
            };
          }
        }

        // Heuristic fallback for multi-camera Android phones whose labels lack focal text & before native match:
        // On 3+ rear camera phones (0=Main, 1=Ultrawide, 2=Telephoto is standard Android HAL order)
        if (backList.length >= 2 && !this.rearDevices.ultrawide) {
          this.rearDevices.ultrawide = {
            deviceId: backList[1].deviceId,
            label: backList[1].label || 'Ultrawide 0.6x',
            baseZoom: 0.6,
            eq35mm: 13
          };
        }
        if (backList.length >= 3 && !this.rearDevices.telephoto) {
          this.rearDevices.telephoto = {
            deviceId: backList[2].deviceId,
            label: backList[2].label || 'Telephoto 5x',
            baseZoom: 5.0,
            eq35mm: 115
          };
        }
      } catch (err) {
        console.warn('Lens enumeration failed:', err);
      }
    }

    _desiredLensRoleForZoom(zoomVal) {
      if (this.facing === 'user') return 'front';
      if (zoomVal < 0.98) return 'ultrawide';
      if (zoomVal > 5.0) return 'telephoto';
      return 'wide';
    }

    async start() {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        this.usingSyntheticFeed = true;
        return;
      }
      try {
        // Initial stream opens camera permissions so enumerateDevices returns full hardware labels & IDs
        await this._openLensStream('wide', true);
        await this.discoverLenses();
        const neededRole = this._desiredLensRoleForZoom(this.currentZoom);
        if (neededRole !== this.activeLensRole) {
          await this._openLensStream(neededRole, false);
        } else {
          this._applyHardwareTrackZoom(this.currentZoom);
        }
      } catch (err) {
        console.warn('Physical camera unavailable, activating interactive 3D horizon test sensor:', err);
        this.usingSyntheticFeed = true;
      }
    }

    async toggleFacing() {
      this.facing = this.facing === 'environment' ? 'user' : 'environment';
      if (this.facing === 'user') {
        this.targetZoom = 1.0;
        this.currentZoom = 1.0;
      }
      if (!this.usingSyntheticFeed) {
        this.onLensWillSwitch();
        const role = this._desiredLensRoleForZoom(this.currentZoom);
        await this._openLensStream(role, false);
      }
      return this.facing;
    }

    async _openLensStream(role, isInitialBootstrap = false) {
      if (this.switchingStream) {
        this.pendingLensRole = role;
        return;
      }
      this.switchingStream = true;

      try {
        // Check if current logical camera ALREADY spans Ultrawide (<=0.6x) or Telephoto (>=5.0x) natively
        // via Android 11+ CONTROL_ZOOM_RATIO when no separate physical deviceId is exposed:
        const targetEntry = role === 'front' ? this.frontDevice : this.rearDevices[role];
        const currentEntry = this.activeLensRole === 'front' ? this.frontDevice : this.rearDevices[this.activeLensRole];

        const hasDistinctDevice = targetEntry && targetEntry.deviceId
          && (!currentEntry || targetEntry.deviceId !== currentEntry.deviceId);

        if (!isInitialBootstrap && this.activeStream && !hasDistinctDevice && role !== 'front' && this.activeLensRole !== 'front') {
          // Logical camera handles physical sensor handoff via hardware zoom constraint!
          this.activeLensRole = role;
          this._applyHardwareTrackZoom(this.currentZoom);
          this.switchingStream = false;
          return;
        }

        if (!isInitialBootstrap) {
          this.onLensWillSwitch();
        }

        // Request high-resolution 4:3 open-gate stream for maximum 360° Horizon Lock inscribed circle!
        const videoConstraints = {
          width: { ideal: 1920 },
          height: { ideal: 1440 },
          frameRate: { ideal: 60, min: 30 }
        };

        if (targetEntry && targetEntry.deviceId) {
          videoConstraints.deviceId = { exact: targetEntry.deviceId };
        } else {
          videoConstraints.facingMode = { ideal: role === 'front' ? 'user' : 'environment' };
        }

        const newStream = await navigator.mediaDevices.getUserMedia({
          video: videoConstraints,
          audio: false
        });

        const oldStream = this.activeStream;
        this.activeStream = newStream;
        this.activeTrack = newStream.getVideoTracks()[0] || null;
        this.activeLensRole = role;
        this.usingSyntheticFeed = false;

        // Inspect hardware zoom capabilities of opened track
        this.hwZoomRange = null;
        this.hwZoomApplied = 1.0;
        if (this.activeTrack && typeof this.activeTrack.getCapabilities === 'function') {
          try {
            const caps = this.activeTrack.getCapabilities();
            if (caps && caps.zoom && typeof caps.zoom.min === 'number' && typeof caps.zoom.max === 'number') {
              this.hwZoomRange = { min: caps.zoom.min, max: caps.zoom.max };
            }
          } catch (_) { /* ignore */ }
        }

        this.video.srcObject = newStream;
        await this.video.play().catch(() => {});

        if (oldStream) {
          oldStream.getTracks().forEach(t => t.stop());
        }

        this._applyHardwareTrackZoom(this.currentZoom);

        if (global.HLNative && typeof global.HLNative.haptic === 'function' && !isInitialBootstrap) {
          try { global.HLNative.haptic('tick'); } catch (_) {}
        }
      } catch (err) {
        console.warn('Lens switch fallback:', err);
        if (!this.activeStream) {
          this.usingSyntheticFeed = true;
        }
      } finally {
        this.switchingStream = false;
        if (this.pendingLensRole && this.pendingLensRole !== this.activeLensRole) {
          const next = this.pendingLensRole;
          this.pendingLensRole = null;
          this._openLensStream(next, false);
        } else {
          this.pendingLensRole = null;
        }
      }
    }

    _applyHardwareTrackZoom(desiredUserZoom) {
      if (!this.activeTrack || !this.hwZoomRange) {
        this.hwZoomApplied = 1.0;
        return;
      }
      const lensBase = this._getActiveOpticalBaseZoom();
      // If logical camera natively supports < 1.0 (e.g. min=0.5 or 0.6), desiredUserZoom maps directly!
      let hwTarget = this.hwZoomRange.min <= 0.7 ? desiredUserZoom : (desiredUserZoom / lensBase);
      hwTarget = clamp(hwTarget, this.hwZoomRange.min, this.hwZoomRange.max);

      if (Math.abs(hwTarget - this.hwZoomApplied) < 0.015) return;
      this.hwZoomApplied = hwTarget;
      try {
        this.activeTrack.applyConstraints({ advanced: [{ zoom: hwTarget }] }).catch(() => {});
      } catch (_) { /* ignore */ }
    }

    _getActiveOpticalBaseZoom() {
      if (this.activeLensRole === 'front') return 1.0;
      // If logical camera handles 0.6..10x directly via single deviceId:
      const uw = this.rearDevices.ultrawide;
      const wide = this.rearDevices.wide;
      const tele = this.rearDevices.telephoto;

      if (this.activeLensRole === 'ultrawide') {
        if (uw && wide && uw.deviceId !== wide.deviceId) return uw.baseZoom || 0.6;
        return this.hwZoomRange && this.hwZoomRange.min <= 0.7 ? this.hwZoomApplied : 0.6;
      }
      if (this.activeLensRole === 'telephoto') {
        if (tele && wide && tele.deviceId !== wide.deviceId) return tele.baseZoom || 5.0;
        return this.hwZoomRange ? this.hwZoomApplied : 1.0;
      }
      return this.hwZoomRange ? this.hwZoomApplied : 1.0;
    }

    /**
     * Steps zoom servo each frame (60/120fps), triggers physical Ultrawide (<1.0x) and
     * Telephoto (>5.0x) camera switching, and returns exact source element & zoom factor.
     */
    step(nowMs, simulatedPhoneRollRad = 0) {
      const dt = clamp((nowMs - this.lastStepMs) / 1000, 0.001, 0.08);
      this.lastStepMs = nowMs;

      // Apply continuous W/T power-zoom rocker if held down in Video Mode
      if (this.rockerDirection !== 0) {
        const logTarget = Math.log(this.targetZoom) + this.rockerDirection * this.videoZoomSpeed * dt;
        this.targetZoom = clamp(Math.exp(logTarget), MIN_ZOOM, MAX_ZOOM);
      }

      if (this.captureMode === 'video') {
        // Cinema Log-Space Power-Zoom Servo (speed-clamped + smoothness S-curve damped!)
        const uCurr = Math.log(this.currentZoom);
        const uTarget = Math.log(this.targetZoom);
        const diff = uTarget - uCurr;

        // Smoothness 0..100 maps inertia tau from 0.018s (instant linear) to 0.68s (velvet cinema feather)
        const smoothNorm = this.videoZoomSmoothness / 100;
        const tau = 0.018 + smoothNorm * smoothNorm * 0.66;
        const maxRate = this.videoZoomSpeed; // octaves/sec

        const desiredVel = clamp(diff / Math.max(tau, 0.04), -maxRate, maxRate);
        const velBlend = 1 - Math.exp(-dt / tau);
        this.logZoomVel += (desiredVel - this.logZoomVel) * velBlend;

        let uNext = uCurr + this.logZoomVel * dt;
        // Prevent tiny overshoot oscillation when arriving at target
        if ((diff > 0 && uNext > uTarget && smoothNorm < 0.25) || Math.abs(diff) < 0.0008) {
          if (Math.abs(this.logZoomVel) < 0.02) {
            uNext = uTarget;
            this.logZoomVel = 0;
          }
        }
        this.currentZoom = clamp(Math.exp(uNext), MIN_ZOOM, MAX_ZOOM);
      } else {
        // Photo mode: snappy responsive framing
        const uCurr = Math.log(this.currentZoom);
        const uTarget = Math.log(this.targetZoom);
        const blend = 1 - Math.exp(-dt * 26);
        this.currentZoom = clamp(Math.exp(uCurr + (uTarget - uCurr) * blend), MIN_ZOOM, MAX_ZOOM);
        this.logZoomVel = 0;
      }

      // Check physical lens boundary crossings:
      //  - 0.6x .. <0.98x : ULTRAWIDE camera
      //  - 1.0x .. 5.0x   : MAIN WIDE camera
      //  - >5.0x .. 10.0x : TELEPHOTO camera
      const desiredRole = this._desiredLensRoleForZoom(this.currentZoom);
      if (!this.usingSyntheticFeed) {
        if (desiredRole !== this.activeLensRole && !this.switchingStream) {
          this._openLensStream(desiredRole, false);
        } else {
          this._applyHardwareTrackZoom(this.currentZoom);
        }
      } else {
        this.activeLensRole = desiredRole;
      }

      // Compute residual GPU shader zoom factor on top of active optical lens + hardware zoom
      let digitalZoomFactor = 1.0;
      if (this.usingSyntheticFeed) {
        // Synthetic sensor natively covers 0.6x ultrawide field of view across its full 1600x1200 frame
        digitalZoomFactor = this.currentZoom / MIN_ZOOM;
      } else {
        const uw = this.rearDevices.ultrawide;
        const wide = this.rearDevices.wide;
        const tele = this.rearDevices.telephoto;

        if (this.activeLensRole === 'ultrawide' && uw && wide && uw.deviceId !== wide.deviceId) {
          const base = this.hwZoomRange ? (uw.baseZoom * this.hwZoomApplied) : (uw.baseZoom || 0.6);
          digitalZoomFactor = Math.max(1.0, this.currentZoom / base);
        } else if (this.activeLensRole === 'telephoto' && tele && wide && tele.deviceId !== wide.deviceId) {
          const base = this.hwZoomRange ? (tele.baseZoom * this.hwZoomApplied) : (tele.baseZoom || 5.0);
          digitalZoomFactor = Math.max(1.0, this.currentZoom / base);
        } else if (this.hwZoomRange) {
          digitalZoomFactor = Math.max(1.0, this.currentZoom / Math.max(this.hwZoomApplied, 0.1));
        } else {
          // Single-lens fallback device
          digitalZoomFactor = Math.max(1.0, this.currentZoom);
        }
      }

      let sourceElem = this.video;
      let srcW = this.video.videoWidth || 1280;
      let srcH = this.video.videoHeight || 960;

      if (this.usingSyntheticFeed || this.video.readyState < 2) {
        this._renderSyntheticWorldSensor(nowMs, simulatedPhoneRollRad);
        sourceElem = this.synthCanvas;
        srcW = this.synthCanvas.width;
        srcH = this.synthCanvas.height;
      }

      return {
        sourceElem,
        srcW,
        srcH,
        currentZoom: this.currentZoom,
        targetZoom: this.targetZoom,
        digitalZoomFactor,
        lensRole: this.activeLensRole,
        lensLabel: this.getActiveLensBadgeText(),
        mirrorFront: this.facing === 'user' && !this.usingSyntheticFeed,
        usingSynthetic: this.usingSyntheticFeed
      };
    }

    getActiveLensBadgeText() {
      if (this.facing === 'user') return 'FRONT 24mm';
      if (this.activeLensRole === 'ultrawide') {
        const mm = (this.rearDevices.ultrawide && this.rearDevices.ultrawide.eq35mm) || 13;
        return `ULTRAWIDE ${mm}mm`;
      }
      if (this.activeLensRole === 'telephoto') {
        const mm = (this.rearDevices.telephoto && this.rearDevices.telephoto.eq35mm) || 115;
        return `TELEPHOTO ${mm}mm`;
      }
      const mm = (this.rearDevices.wide && this.rearDevices.wide.eq35mm) || 24;
      return `MAIN WIDE ${mm}mm`;
    }

    /**
     * Renders a rich, physically accurate 4:3 world scene rotated by -simulatedPhoneRollRad
     * (exact physical camera sensor projection when the phone tilts +simulatedPhoneRollRad CW!),
     * so live preview & desktop testing demonstrate real 360° Horizon Lock & 0.6x-10x optical zoom!
     */
    _renderSyntheticWorldSensor(nowMs, phoneRollCwRad) {
      const ctx = this.synthCtx;
      const w = this.synthCanvas.width;
      const h = this.synthCanvas.height;
      const t = nowMs * 0.001;

      ctx.save();
      ctx.translate(w * 0.5, h * 0.5);
      // When physical phone tilts CW by +phi, the world projects CCW by -phi onto the sensor!
      ctx.rotate(-phoneRollCwRad);

      const span = Math.hypot(w, h) * 0.65;

      // 1. Golden-hour twilight sky gradient
      const skyGrad = ctx.createLinearGradient(0, -span, 0, 0);
      skyGrad.addColorStop(0.0, '#0f223d');
      skyGrad.addColorStop(0.48, '#234b73');
      skyGrad.addColorStop(0.82, '#c86d51');
      skyGrad.addColorStop(1.0, '#f4b069');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(-span, -span, span * 2, span);

      // Sun disc & atmospheric glow
      const sunX = 160 + Math.sin(t * 0.18) * 18;
      const sunY = -145;
      const sunGlow = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, 210);
      sunGlow.addColorStop(0, 'rgba(255, 244, 214, 0.98)');
      sunGlow.addColorStop(0.25, 'rgba(255, 198, 120, 0.55)');
      sunGlow.addColorStop(1, 'rgba(255, 150, 90, 0)');
      ctx.fillStyle = sunGlow;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 210, 0, Math.PI * 2);
      ctx.fill();

      // 2. Distant mountain ridge (high-frequency detail for zoom & AI neural super-res testing)
      ctx.fillStyle = '#25364d';
      ctx.beginPath();
      ctx.moveTo(-span, 0);
      const peaks = [-950, -210, -720, -95, -510, -245, -280, -120, -60, -275, 180, -110, 410, -230, 680, -130, 950, -195];
      for (let i = 0; i < peaks.length; i += 2) {
        ctx.lineTo(peaks[i], peaks[i + 1]);
      }
      ctx.lineTo(span, 0);
      ctx.closePath();
      ctx.fill();

      // 3. Architectural skyline & crimson tower landmark (tests Wetzlar Red & Nordic Gold color science!)
      const blds = [
        [-460, 58, 118, '#172334'], [-385, 44, 156, '#1c2b3f'], [-320, 64, 98, '#152030'],
        [-235, 50, 205, '#1e2f45'], [-170, 38, 140, '#8c2d38'], [-115, 56, 174, '#182638'],
        [-42, 46, 248, '#20324a'], [22, 62, 132, '#162334'], [105, 48, 165, '#1d2d42'],
        [255, 54, 144, '#1a283b'], [330, 42, 188, '#9e353f'], [395, 66, 112, '#152233']
      ];
      for (const [bx, bw, bh, bcol] of blds) {
        ctx.fillStyle = bcol;
        ctx.fillRect(bx, -bh, bw, bh);
        // Illuminated windows grid (sharp 10x telephoto detail!)
        ctx.fillStyle = 'rgba(255, 224, 158, 0.72)';
        for (let wy = -bh + 12; wy < -10; wy += 14) {
          for (let wx = bx + 7; wx < bx + bw - 7; wx += 11) {
            if (((wx * 13 + wy * 7) & 3) !== 0) {
              ctx.fillRect(wx, wy, 5, 7);
            }
          }
        }
      }

      // 4. Dead-flat water / reflective bay below y = 0 (makes 0.0° horizon crystal clear!)
      const waterGrad = ctx.createLinearGradient(0, 0, 0, span);
      waterGrad.addColorStop(0.0, '#2a4863');
      waterGrad.addColorStop(0.35, '#162c42');
      waterGrad.addColorStop(1.0, '#091522');
      ctx.fillStyle = waterGrad;
      ctx.fillRect(-span, 0, span * 2, span);

      // True world horizon crisp shoreline
      ctx.fillStyle = 'rgba(255, 215, 165, 0.85)';
      ctx.fillRect(-span, -1.5, span * 2, 3);

      // Animated water shimmer ripples
      ctx.fillStyle = 'rgba(255, 206, 140, 0.36)';
      for (let i = 0; i < 28; i++) {
        const ry = 10 + i * 16;
        const rw = Math.max(14, 130 - i * 3.5);
        const rx = sunX + Math.sin(t * 2.1 + i * 0.9) * (18 + i * 1.4) - rw * 0.5;
        ctx.fillRect(rx, ry, rw, 2.5);
      }

      ctx.restore();
    }
  }

  global.HLCameraManager = CameraManager;
})(window);
