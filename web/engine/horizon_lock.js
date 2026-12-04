/**
 * HLcam S26 Ultra-Grade 360° Horizon Lock Engine
 *
 * Physics & Sensor Fusion:
 * - Primary: Native Android 200-500Hz 6-DOF GAME_ROTATION_VECTOR quaternion + GYROSCOPE + GRAVITY
 * - Secondary: Web DeviceMotionEvent (gyro + gravity) & DeviceOrientationEvent
 * - Continuous unwrapped angle domain (-inf, +inf) — zero ±90° gimbal lock, zero ±180° flip, zero 360° snap
 * - Pitch-flat singularity guard (smoothstep weighting on in-plane gravity magnitude)
 * - Linear-acceleration shake rejection during running/impacts
 * - Modes:
 *    * 'auto'   : Scans angular speed (°/s) & angular accel (°/s²) -> live SLOW / NORMAL / FAST regimes
 *    * 'fast'   : Zero-lag 360° whip-rotation lock with 18ms gyro feed-forward lookahead
 *    * 'smooth' : Critically-damped 2nd-order cinema gimbal spring-damper + X/Y micro-shake EIS
 *    * 'off'    : Unstabilized reference pass-through
 */
(function (global) {
  'use strict';

  const DEG2RAD = Math.PI / 180;
  const RAD2DEG = 180 / Math.PI;

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function smoothstep(e0, e1, x) {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function shortestAngleDelta(fromRad, toRad) {
    return Math.atan2(Math.sin(toRad - fromRad), Math.cos(toRad - fromRad));
  }

  class HorizonLockEngine {
    constructor() {
      // 'auto' | 'fast' | 'smooth' | 'off'
      this.mode = localStorage.getItem('hlcam_hl_mode') || 'auto';
      this.calibrationOffsetRad = parseFloat(localStorage.getItem('hlcam_hl_cal') || '0') || 0;

      // Sensor state
      this.hasHardwareImu = false;
      this.imuSource = 'standby'; // 'native-6dof' | 'web-imu' | 'simulator' | 'standby'
      this.sensorHz = 0;

      // Continuous unwrapped CW phone roll angle (radians)
      this.initialized = false;
      this.fusedRollRad = 0;
      this.renderRollRad = 0;
      this.springVelRad = 0;

      // Angular velocity & acceleration (CW positive, rad/s & deg/s)
      this.rawOmegaCw = 0;
      this.filteredOmegaCw = 0;
      this.prevOmegaCw = 0;
      this.angularSpeedDeg = 0;
      this.angularAccelDeg = 0;
      this.gyroBiasZ = 0;

      // 2D Pitch/Yaw translational micro-shake EIS offsets (normalized [-0.04, 0.04])
      this.eisOffsetX = 0;
      this.eisOffsetY = 0;
      this.rawWx = 0;
      this.rawWy = 0;

      // Latest normalized gravity / sky-up vector in device coordinates
      this.upX = 0;
      this.upY = 1;
      this.upZ = 0;
      this.accelMag = 9.81;

      // Auto-scanner live regime: 'SLOW' | 'NORMAL' | 'FAST'
      this.autoRegime = 'SLOW';
      this.fastHoldUntilMs = 0;
      this.normalHoldUntilMs = 0;

      // Interactive simulator (used on desktop or when manually testing 360° spins)
      this.simEnabled = false;
      this.simAngleDeg = 0;
      this.simPrevAngleDeg = 0;
      this.simAutoSweep = null; // null | 'slow' | 'normal' | 'fast'
      this.simPhase = 0;

      this.lastTickMs = performance.now();
      this._bindWebSensors();
    }

    _bindWebSensors() {
      // Detect iOS Safari where accelerationIncludingGravity has inverted sign vs Android/W3C
      const ua = navigator.userAgent || '';
      const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      const gravSign = isIOS ? -1 : 1;

      global.addEventListener('devicemotion', (ev) => {
        if (global.HLNative && typeof global.HLNative.getImuCsv === 'function') {
          return; // Native 200-500Hz Android bridge takes priority
        }
        const ag = ev.accelerationIncludingGravity;
        const rr = ev.rotationRate;
        if (ag && (ag.x !== null || ag.y !== null)) {
          const gx = (ag.x || 0) * gravSign;
          const gy = (ag.y || 0) * gravSign;
          const gz = (ag.z || 0) * gravSign;
          const mag = Math.hypot(gx, gy, gz);
          if (mag > 0.5) {
            this.upX = gx / mag;
            this.upY = gy / mag;
            this.upZ = gz / mag;
            this.accelMag = mag;
            this.hasHardwareImu = true;
            this.imuSource = 'web-imu';
            if (ev.interval > 0) {
              // Web interval can be reported in ms or s depending on browser
              const dtSec = ev.interval > 1 ? ev.interval / 1000 : ev.interval;
              this.sensorHz = Math.round(clamp(1 / dtSec, 30, 240));
            } else {
              this.sensorHz = 60;
            }
          }
        }
        if (rr) {
          // W3C rotationRate.alpha is deg/s around Z axis (CCW positive) -> CW = -alpha
          if (typeof rr.alpha === 'number') {
            this.rawOmegaCw = -rr.alpha * DEG2RAD;
          }
          if (typeof rr.beta === 'number') this.rawWx = rr.beta * DEG2RAD;
          if (typeof rr.gamma === 'number') this.rawWy = rr.gamma * DEG2RAD;
        }
      }, { passive: true });
    }

    async requestWebPermissionIfNeeded() {
      if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
        try {
          await DeviceMotionEvent.requestPermission();
        } catch (_) { /* ignore */ }
      }
    }

    setMode(mode) {
      if (['auto', 'fast', 'smooth', 'off'].includes(mode)) {
        this.mode = mode;
        localStorage.setItem('hlcam_hl_mode', mode);
      }
    }

    calibrateZero() {
      // Locks current physical phone pose as exact 0.0° reference (wrapped to [-10°, +10°] trim or full zero)
      const wrapped = Math.atan2(Math.sin(this.fusedRollRad), Math.cos(this.fusedRollRad));
      if (Math.abs(wrapped * RAD2DEG) <= 12) {
        this.calibrationOffsetRad = wrapped;
      } else {
        this.calibrationOffsetRad = 0;
      }
      localStorage.setItem('hlcam_hl_cal', String(this.calibrationOffsetRad));
      return this.calibrationOffsetRad * RAD2DEG;
    }

    resetCalibration() {
      this.calibrationOffsetRad = 0;
      localStorage.setItem('hlcam_hl_cal', '0');
    }

    setSimulatorAngle(deg, enable = true) {
      this.simEnabled = enable;
      this.simAutoSweep = null;
      this.simPrevAngleDeg = deg;
      this.simAngleDeg = deg;
    }

    setSimulatorSweep(kind) {
      if (!kind) {
        this.simAutoSweep = null;
        return;
      }
      this.simEnabled = true;
      this.simPrevAngleDeg = this.simAngleDeg;
      this.simAutoSweep = kind; // 'slow' | 'normal' | 'fast'
    }

    disableSimulator() {
      this.simEnabled = false;
      this.simAutoSweep = null;
    }

    _pollNativeImu() {
      if (!global.HLNative || typeof global.HLNative.getImuCsv !== 'function') {
        return false;
      }
      try {
        const csv = global.HLNative.getImuCsv();
        if (!csv) return false;
        const p = csv.split(',');
        if (p.length < 11) return false;
        const active = parseInt(p[0], 10);
        if (!active) return false;

        const ux = parseFloat(p[1]);
        const uy = parseFloat(p[2]);
        const uz = parseFloat(p[3]);
        const wx = parseFloat(p[4]);
        const wy = parseFloat(p[5]);
        const wz = parseFloat(p[6]);
        const ax = parseFloat(p[7]);
        const ay = parseFloat(p[8]);
        const az = parseFloat(p[9]);
        const hz = parseFloat(p[10]);

        const uMag = Math.hypot(ux, uy, uz);
        if (uMag > 0.2) {
          this.upX = ux / uMag;
          this.upY = uy / uMag;
          this.upZ = uz / uMag;
        }
        // Android gyroscope +Z points out of screen -> +wz is CCW -> CW roll rate is -wz
        this.rawWx = wx || 0;
        this.rawWy = wy || 0;
        this.rawOmegaCw = -(wz || 0);
        this.accelMag = Math.hypot(ax || 0, ay || 0, az || 0) || 9.81;
        this.sensorHz = hz > 0 ? Math.round(hz) : 200;
        this.hasHardwareImu = true;
        this.imuSource = 'native-6dof';
        return true;
      } catch (_) {
        return false;
      }
    }

    /**
     * Advances sensor fusion & stabilization state by one display frame.
     * Returns telemetry + exact counter-rotation radians to keep horizon at 0.0°.
     */
    update(nowMs = performance.now()) {
      const dt = clamp((nowMs - this.lastTickMs) / 1000, 0.001, 0.08);
      this.lastTickMs = nowMs;

      if (!this.simEnabled) {
        this._pollNativeImu();
      }

      if (this.simEnabled) {
        this.imuSource = 'simulator';
        this.sensorHz = 120;
        if (this.simAutoSweep === 'slow') {
          // Gentle ~11°/s breathing tilt -> triggers SLOW in AUTO scanner
          this.simPhase += dt * 0.55;
          this.simAngleDeg = Math.sin(this.simPhase) * 20;
        } else if (this.simAutoSweep === 'normal') {
          // Steady ~52°/s full 360° continuous rotation -> triggers NORMAL in AUTO scanner
          this.simAngleDeg = ((((this.simAngleDeg + 52 * dt + 360) % 720) + 720) % 720) - 360;
        } else if (this.simAutoSweep === 'fast') {
          // Whip ~240°/s rapid 360° spin -> triggers FAST in AUTO scanner
          this.simAngleDeg = ((((this.simAngleDeg + 240 * dt + 360) % 720) + 720) % 720) - 360;
        }

        const simRad = this.simAngleDeg * DEG2RAD;
        const prevRad = this.simPrevAngleDeg * DEG2RAD;
        const dSim = shortestAngleDelta(prevRad, simRad);
        this.simPrevAngleDeg = this.simAngleDeg;

        this.upX = -Math.sin(simRad);
        this.upY = Math.cos(simRad);
        this.upZ = 0;
        this.rawOmegaCw = dSim / dt;
        this.rawWx = 0;
        this.rawWy = 0;
        this.accelMag = 9.81;
      }

      // 1. Stationary gyroscope Z-bias self-calibration
      const linShock = Math.abs(this.accelMag - 9.80665);
      if (!this.simEnabled && Math.abs(this.rawOmegaCw) < 0.018 && linShock < 0.35) {
        this.gyroBiasZ = this.gyroBiasZ * 0.995 + this.rawOmegaCw * 0.005;
      }
      const omegaCw = this.rawOmegaCw - (this.simEnabled ? 0 : this.gyroBiasZ);

      // 2. Smooth angular velocity & acceleration estimation for AUTO speed scanner
      const velAlpha = 1 - Math.exp(-dt * 28);
      this.prevOmegaCw = this.filteredOmegaCw;
      this.filteredOmegaCw += (omegaCw - this.filteredOmegaCw) * velAlpha;

      const instSpeedDeg = Math.abs(this.filteredOmegaCw) * RAD2DEG;
      const instAccelDeg = Math.abs((this.filteredOmegaCw - this.prevOmegaCw) / dt) * RAD2DEG;
      this.angularSpeedDeg = this.angularSpeedDeg * 0.72 + instSpeedDeg * 0.28;
      this.angularAccelDeg = this.angularAccelDeg * 0.65 + instAccelDeg * 0.35;

      // 3. Continuous multi-turn unwrapped sensor fusion (Quaternion Gravity + Gyro)
      const inPlaneMag = Math.hypot(this.upX, this.upY);
      const gravMeasRad = Math.atan2(-this.upX, this.upY) - this.calibrationOffsetRad;

      if (!this.initialized && (this.hasHardwareImu || this.simEnabled)) {
        this.fusedRollRad = gravMeasRad;
        this.renderRollRad = gravMeasRad;
        this.initialized = true;
      } else if (this.hasHardwareImu || this.simEnabled) {
        // Gyroscope propagation
        const predictedRad = this.fusedRollRad + omegaCw * dt;

        // Pitch-singularity confidence (0 when phone lies flat horizontal, 1 when upright/tilted)
        const pitchWeight = smoothstep(0.12, 0.34, inPlaneMag);

        // Shake confidence (suppresses linear hand acceleration spikes on accelerometer fallback)
        const shakeWeight = this.imuSource === 'native-6dof'
          ? 1.0 // Native GAME_ROTATION_VECTOR is already hardware Kalman-fused
          : (1.0 - smoothstep(1.8, 4.5, linShock));

        const fusionGain = (this.imuSource === 'native-6dof' || this.simEnabled) ? 0.38 : 0.14;
        const delta = shortestAngleDelta(predictedRad, gravMeasRad);
        this.fusedRollRad = predictedRad + delta * fusionGain * pitchWeight * shakeWeight;
      }

      // 4. Determine active stabilization dynamics based on mode ('auto' | 'fast' | 'smooth' | 'off')
      if (this.mode === 'off') {
        this.renderRollRad = 0;
        this.springVelRad = 0;
        this.eisOffsetX *= 0.85;
        this.eisOffsetY *= 0.85;
        return this.getTelemetry();
      }

      // Update AUTO scanner state with clean hysteresis (no rapid flapping)
      if (this.angularSpeedDeg > 92 || this.angularAccelDeg > 420) {
        this.autoRegime = 'FAST';
        this.fastHoldUntilMs = nowMs + 240;
      } else if (nowMs < this.fastHoldUntilMs) {
        this.autoRegime = 'FAST';
      } else if (this.angularSpeedDeg > 17 || this.angularAccelDeg > 115) {
        this.autoRegime = 'NORMAL';
        this.normalHoldUntilMs = nowMs + 180;
      } else if (nowMs < this.normalHoldUntilMs) {
        this.autoRegime = 'NORMAL';
      } else {
        this.autoRegime = 'SLOW';
      }

      let activeProfile = this.mode;
      if (this.mode === 'auto') {
        if (this.autoRegime === 'FAST') activeProfile = 'fast';
        else if (this.autoRegime === 'NORMAL') activeProfile = 'balanced';
        else activeProfile = 'smooth';
      }

      let omegaNatural = 24;   // rad/s spring bandwidth
      let leadTimeSec = 0.008; // pipeline latency feed-forward lookahead
      let deadbandRad = 0.0;
      let eisStrength = 0.014;

      if (activeProfile === 'fast') {
        // Whip-spin zero-lag 360° lock
        omegaNatural = 62;
        leadTimeSec = 0.018;
        deadbandRad = 0.0;
        eisStrength = 0.006;
      } else if (activeProfile === 'balanced') {
        // S26 Ultra normal rotation tracking
        omegaNatural = 26;
        leadTimeSec = 0.009;
        deadbandRad = 0.0005;
        eisStrength = 0.014;
      } else {
        // Cinema Smooth gimbal mode (or AUTO -> SLOW)
        omegaNatural = 14.5;
        leadTimeSec = 0.002;
        deadbandRad = 0.0012; // ~0.07° micro-tremor suppression
        eisStrength = 0.022;
      }

      const targetRollRad = this.fusedRollRad + omegaCw * leadTimeSec;
      const errRad = targetRollRad - this.renderRollRad;

      if (activeProfile === 'fast') {
        // High-bandwidth exponential + feed-forward tracking (zero overshoot on 360° whip spins)
        const alpha = 1 - Math.exp(-omegaNatural * dt);
        this.renderRollRad += errRad * alpha;
        this.springVelRad = omegaCw;
      } else {
        // Critically-damped 2nd-order spring-damper (zeta = 1.0 => zero ringing, velvet cinema stop)
        const effectiveErr = Math.abs(errRad) < deadbandRad ? 0 : errRad;
        const accel = (omegaNatural * omegaNatural) * effectiveErr - (2 * omegaNatural) * (this.springVelRad - omegaCw * 0.35);
        this.springVelRad += accel * dt;
        this.renderRollRad += this.springVelRad * dt;
      }

      // 5. Subtle X/Y translational micro-shake EIS from pitch/yaw gyro
      const targetEisX = clamp(-this.rawWy * eisStrength, -0.022, 0.022);
      const targetEisY = clamp(this.rawWx * eisStrength, -0.022, 0.022);
      const eisDecay = 1 - Math.exp(-dt * 14);
      this.eisOffsetX += (targetEisX - this.eisOffsetX) * eisDecay;
      this.eisOffsetY += (targetEisY - this.eisOffsetY) * eisDecay;

      return this.getTelemetry();
    }

    /**
     * Computes exact 360°-safe overscan scale so rotating the output viewport (outW x outH)
     * through ANY angle 0°..360° inside camera source (srcW x srcH) NEVER shows black corners
     * and NEVER breathes/pumps FOV during rotation.
     */
    compute360SafeScale(srcW, srcH, outW, outH) {
      if (this.mode === 'off') {
        return Math.max(outW / Math.max(srcW, 1), outH / Math.max(srcH, 1));
      }
      const diagOut = Math.hypot(outW, outH);
      const inscribedSrc = Math.min(Math.max(srcW, 1), Math.max(srcH, 1));
      // +2.5% margin covers X/Y micro-shake EIS translation without ever exposing border pixels
      return (diagOut / inscribedSrc) * 1.025;
    }

    getTelemetry() {
      // Normalize display roll into [-180°, +180°] while keeping renderRollRad continuous!
      const normRollDeg = Math.atan2(Math.sin(this.fusedRollRad), Math.cos(this.fusedRollRad)) * RAD2DEG;
      const residualErrDeg = this.mode === 'off'
        ? normRollDeg
        : Math.atan2(Math.sin(this.fusedRollRad - this.renderRollRad), Math.cos(this.fusedRollRad - this.renderRollRad)) * RAD2DEG;

      return {
        mode: this.mode,
        locked: this.mode !== 'off',
        autoRegime: this.autoRegime, // 'SLOW' | 'NORMAL' | 'FAST'
        counterRotateRad: this.renderRollRad, // exact CW canvas rotation to apply
        phoneRollDeg: normRollDeg,
        continuousTurns: this.fusedRollRad / (Math.PI * 2),
        residualDeg: residualErrDeg,
        angularSpeedDeg: this.angularSpeedDeg,
        eisX: this.eisOffsetX,
        eisY: this.eisOffsetY,
        imuSource: this.imuSource,
        sensorHz: this.sensorHz
      };
    }
  }

  global.HLHorizonEngine = new HorizonLockEngine();
})(window);
