/**
 * HLcam Main Application Controller
 * Ties together:
 * 1. Google Material You (Android 12-16 Monet Dynamic Color + M3 Expressive UI)
 * 2. S26 Ultra 360° Horizon Lock (AUTO Slow/Normal/Fast scanner, FAST, SMOOTH)
 * 3. True Multi-Lens Hardware Switching (0.6x Ultrawide, 1x-5x Wide, >5.0x Telephoto) + 0.6-10x Slider
 * 4. Photo Mode Wetzlar & Nordic Optical Color-Science Presets
 * 5. Video Mode Cinema Servo Zoom Speed & Zoom Smoothness + Horizon-Locked Video Recording
 * 6. Dual-Engine Free Keyless REAL AI Photo Enhancer (DIV2K RDN-ESRGAN WebGL + Vision AI)
 * 7. Free Keyless Multimodal Conversational AI Chatbot (Tab 3 after Photo & Video)
 */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);

  const state = {
    activeTab: 'photo',        // 'photo' | 'video' | 'chat'
    aspectRatio: localStorage.getItem('hlcam_aspect') || '3:4',
    autoPromptAi: localStorage.getItem('hlcam_auto_ai') === '1',
    aiTier: 'fast',            // 'fast' | 'pro'
    isRecording: false,
    mediaRecorder: null,
    recChunks: [],
    recStartMs: 0,
    recTimerInterval: null,
    mediaItems: [],            // [{ id, type: 'photo'|'video', originalUrl, enhancedUrl?, mime, name, width, height, diagnosis? }]
    selectedMediaIdx: -1,
    compareSplitPct: 50,
    chatPendingImage: null
  };

  function haptic(kind = 'tick') {
    try {
      if (window.HLNative && typeof window.HLNative.haptic === 'function') {
        window.HLNative.haptic(kind);
      } else if (navigator.vibrate) {
        navigator.vibrate(kind === 'confirm' ? 18 : 6);
      }
    } catch (_) { /* ignore */ }
  }

  let toastTimer = null;
  function showToast(msg, durationMs = 2400) {
    const el = $('m3Toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), durationMs);
  }

  function getOutputDimensions(baseShortEdge = 1080) {
    if (state.aspectRatio === '9:16') return { w: baseShortEdge, h: Math.round(baseShortEdge * 16 / 9) };
    if (state.aspectRatio === '1:1') return { w: baseShortEdge, h: baseShortEdge };
    return { w: baseShortEdge, h: Math.round(baseShortEdge * 4 / 3) }; // 3:4 default
  }

  // ==================== INITIALIZE ENGINES ====================
  window.HLMaterialYou.apply();

  const rawVideo = $('rawCameraVideo');
  const vfCanvas = $('viewfinderCanvas');
  const colorRenderer = new window.HLColorScience(vfCanvas);
  const horizonEngine = window.HLHorizonEngine;
  const camManager = new window.HLCameraManager(rawVideo, () => {
    colorRenderer.captureLensCrossfadeSnapshot();
  });

  // ==================== BUILD DYNAMIC UI CONTROLS ====================
  let presetCat = localStorage.getItem('hlcam_cat') || 'All';
  function renderPhotoPresetsCarousel() {
    const strip = $('photoPresetsStrip');
    strip.innerHTML = '';
    const presets = colorRenderer.getPresets();
    const activeId = colorRenderer.getActivePreset().id;

    let catRow = $('presetCatRow');
    if (!catRow) {
      catRow = document.createElement('div');
      catRow.id = 'presetCatRow';
      catRow.className = 'preset-cat-row';
      strip.parentNode.insertBefore(catRow, strip);
    }
    catRow.innerHTML = '';
    for (const c of ['All', 'Core', '2000s', 'Film', 'B&W', 'Leica', 'Hasselblad']) {
      const cb = document.createElement('button');
      cb.textContent = c;
      if (c === presetCat) cb.classList.add('active');
      cb.addEventListener('click', () => { presetCat = c; localStorage.setItem('hlcam_cat', c); renderPhotoPresetsCarousel(); });
      catRow.appendChild(cb);
    }

    for (const p of presets) {
      if (presetCat !== 'All' && p.cat !== presetCat) continue;
      const btn = document.createElement('button');
      btn.className = 'preset-pill-card' + (p.id === activeId ? ' active' : '');
      btn.innerHTML = `
        <span class="preset-swatch-dot" style="background:${p.accent}"></span>
        <div>
          <div class="preset-name">${p.name}</div>
          <div class="preset-tag">${p.badge}</div>
        </div>
      `;
      btn.addEventListener('click', () => {
        haptic('tick');
        colorRenderer.setPreset(p.id);
        $('activePresetBadge').textContent = `${p.name} · ${p.badge}`;
        renderPhotoPresetsCarousel();
        showToast(`${p.name} (${p.subtitle})`);
      });
      strip.appendChild(btn);
    }
    const cur = colorRenderer.getActivePreset();
    $('activePresetBadge').textContent = `${cur.name} · ${cur.badge}`;
  }

  function renderMaterialYouSettings() {
    const wrap = $('m3SeedSwatches');
    wrap.innerHTML = '';
    for (const s of window.HLMaterialYou.getPresets()) {
      const btn = document.createElement('button');
      btn.className = 'm3-swatch' + (window.HLMaterialYou.seedId === s.id ? ' active' : '');
      btn.innerHTML = `<span class="swatch-circle" style="background:${s.hex}"></span><span>${s.name}</span>`;
      btn.addEventListener('click', () => {
        haptic('tick');
        window.HLMaterialYou.setSeed(s.id);
        renderMaterialYouSettings();
      });
      wrap.appendChild(btn);
    }

    document.querySelectorAll('#themeModeGroup .seg-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.tmode === window.HLMaterialYou.themeMode);
    });
    document.querySelectorAll('#aspectRatioGroup .seg-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.aspect === state.aspectRatio);
    });
    $('chkAutoAiPrompt').checked = state.autoPromptAi;

    try {
      if (window.HLNative && typeof window.HLNative.getDeviceInfoJson === 'function') {
        const info = JSON.parse(window.HLNative.getDeviceInfoJson());
        $('deviceHardwareSummary').textContent = `${info.manufacturer} ${info.model} • Android SDK ${info.sdkInt} • Monet ${info.sdkInt >= 31 ? 'Active' : 'Seed'}`;
      }
    } catch (_) { /* ignore */ }
  }

  // ==================== NAVIGATION & MODE SWITCHING ====================
  function switchTab(tab) {
    if (state.isRecording && tab !== 'video') {
      showToast('Stop video recording before switching modes');
      return;
    }
    haptic('tick');
    state.activeTab = tab;

    document.querySelectorAll('.m3-nav-item').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === tab);
    });

    const isCamera = (tab === 'photo' || tab === 'video');
    $('cameraWorkspace').classList.toggle('active', isCamera);
    $('chatWorkspace').classList.toggle('active', tab === 'chat');

    if (isCamera) {
      camManager.setCaptureMode(tab);
      $('photoPresetsStrip').classList.remove('hidden');
      if ($('presetCatRow')) $('presetCatRow').classList.remove('hidden');
      $('videoServoPanel').classList.toggle('hidden', tab !== 'video');
      $('btnShutter').classList.toggle('video-mode', tab === 'video');
      if (tab === 'video') {
        $('activePresetBadge').textContent = `Servo ${camManager.videoZoomSpeed.toFixed(1)}x/s · ${Math.round(camManager.videoZoomSmoothness)}% Smooth`;
      } else {
        const cur = colorRenderer.getActivePreset();
        $('activePresetBadge').textContent = `${cur.name} · ${cur.badge}`;
      }
    }
  }

  document.querySelectorAll('.m3-nav-item').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // ==================== 360° HORIZON LOCK CONTROLS ====================
  function syncHorizonModeButtons() {
    document.querySelectorAll('#hlModeGroup .seg-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.hlmode === horizonEngine.mode);
    });
    $('lockStatusDot').classList.toggle('unlocked', horizonEngine.mode === 'off');
    $('horizonReticle').style.opacity = horizonEngine.mode === 'off' ? '0.28' : '0.88';
  }

  document.querySelectorAll('#hlModeGroup .seg-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      haptic('tick');
      horizonEngine.requestWebPermissionIfNeeded();
      horizonEngine.setMode(btn.dataset.hlmode);
      syncHorizonModeButtons();
      const labels = {
        auto: '360° Horizon Lock: AUTO (Scans Slow / Normal / Fast)',
        fast: '360° Horizon Lock: FAST Whip-Rotation Mode',
        smooth: '360° Horizon Lock: SMOOTH Cinema Gimbal Mode',
        off: 'Horizon Lock Disabled'
      };
      showToast(labels[btn.dataset.hlmode]);
    });
  });
  syncHorizonModeButtons();

  // 360° Gimbal Simulator Rig (for verifying Slow/Normal/Fast spins anytime)
  $('btnToggleSim').addEventListener('click', () => {
    haptic('tick');
    const panel = $('simRigPanel');
    const nowHidden = panel.classList.toggle('hidden');
    $('btnToggleSim').classList.toggle('active', !nowHidden);
  });

  $('btnDisableSim').addEventListener('click', () => {
    horizonEngine.disableSimulator();
    $('simRollSlider').value = '0';
    $('simAngleVal').textContent = '0°';
    document.querySelectorAll('.sim-chip').forEach(c => c.classList.remove('active'));
    showToast('Using Live Hardware IMU Sensors');
  });

  $('simRollSlider').addEventListener('input', (e) => {
    const deg = parseFloat(e.target.value) || 0;
    $('simAngleVal').textContent = `${Math.round(deg)}°`;
    document.querySelectorAll('.sim-chip').forEach(c => c.classList.remove('active'));
    horizonEngine.setSimulatorAngle(deg, true);
  });

  document.querySelectorAll('.sim-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      haptic('tick');
      const kind = chip.dataset.sweep;
      document.querySelectorAll('.sim-chip').forEach(c => c.classList.remove('active'));
      if (kind === 'zero') {
        horizonEngine.setSimulatorAngle(0, true);
        $('simRollSlider').value = '0';
        $('simAngleVal').textContent = '0°';
      } else {
        chip.classList.add('active');
        horizonEngine.setSimulatorSweep(kind);
      }
    });
  });

  // ==================== ZOOM SLIDER (0.6x - 10.0x) & VIDEO SERVO ====================
  const zoomSlider = $('zoomSlider');
  let lastZoomRoleNotified = 'wide';

  function updateZoomUiControls(liveZoom) {
    const norm = window.HLCameraManager.zoomToSlider(liveZoom);
    const pct = (norm * 100).toFixed(1);
    $('zoomSliderFill').style.width = `${pct}%`;
    if (document.activeElement !== zoomSlider) {
      zoomSlider.value = String(Math.round(norm * 1000));
    }
    const fmt = liveZoom < 9.95 ? liveZoom.toFixed(1) : '10';
    $('zoomLiveReadout').textContent = `${fmt}x`;

    document.querySelectorAll('#zoomStopsRow .zoom-pill').forEach(pill => {
      const pz = parseFloat(pill.dataset.zoom);
      let isMatch = false;
      if (pz < 0.8) isMatch = liveZoom < 0.85;
      else if (pz < 1.5) isMatch = liveZoom >= 0.85 && liveZoom < 1.65;
      else if (pz < 3.5) isMatch = liveZoom >= 1.65 && liveZoom <= 5.0;
      else if (pz < 7.5) isMatch = liveZoom > 5.0 && liveZoom < 8.5;
      else isMatch = liveZoom >= 8.5;
      pill.classList.toggle('active', isMatch);
    });
  }

  zoomSlider.addEventListener('input', (e) => {
    const t = (parseFloat(e.target.value) || 0) / 1000;
    const z = window.HLCameraManager.sliderToZoom(t);
    camManager.setTargetZoom(z);
  });

  document.querySelectorAll('#zoomStopsRow .zoom-pill').forEach(pill => {
    pill.addEventListener('click', () => {
      haptic('tick');
      const z = parseFloat(pill.dataset.zoom) || 1.0;
      camManager.setTargetZoom(z);
    });
  });

  // Two-finger Pinch-to-Zoom on Viewfinder
  let pinchStartDist = 0;
  let pinchStartZoom = 1.0;
  const vfFrame = $('viewfinderFrame');

  vfFrame.addEventListener('touchstart', (e) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchStartDist = Math.hypot(dx, dy);
      pinchStartZoom = camManager.targetZoom;
    }
  }, { passive: true });

  vfFrame.addEventListener('touchmove', (e) => {
    if (e.touches.length === 2 && pinchStartDist > 12) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const scale = dist / pinchStartDist;
      camManager.setTargetZoom(pinchStartZoom * scale);
    }
  }, { passive: true });

  // Video Mode Servo Zoom Speed & Smoothness Controls
  const sliderSpeed = $('sliderVideoZoomSpeed');
  const sliderSmooth = $('sliderVideoZoomSmooth');

  sliderSpeed.value = String(camManager.videoZoomSpeed);
  $('lblVideoZoomSpeed').textContent = `${camManager.videoZoomSpeed.toFixed(2)}x/s`;
  sliderSmooth.value = String(Math.round(camManager.videoZoomSmoothness));
  $('lblVideoZoomSmooth').textContent = `${Math.round(camManager.videoZoomSmoothness)}%`;

  sliderSpeed.addEventListener('input', (e) => {
    const v = parseFloat(e.target.value) || 1.4;
    camManager.setVideoZoomSpeed(v);
    $('lblVideoZoomSpeed').textContent = `${v.toFixed(2)}x/s`;
    if (state.activeTab === 'video') {
      $('activePresetBadge').textContent = `Servo ${v.toFixed(1)}x/s · ${Math.round(camManager.videoZoomSmoothness)}% Smooth`;
    }
  });

  sliderSmooth.addEventListener('input', (e) => {
    const v = parseFloat(e.target.value) || 72;
    camManager.setVideoZoomSmoothness(v);
    $('lblVideoZoomSmooth').textContent = `${Math.round(v)}%`;
    if (state.activeTab === 'video') {
      $('activePresetBadge').textContent = `Servo ${camManager.videoZoomSpeed.toFixed(1)}x/s · ${Math.round(v)}% Smooth`;
    }
  });

  function bindServoRocker(btnId, dir) {
    const btn = $(btnId);
    const start = (ev) => {
      ev.preventDefault();
      btn.classList.add('held');
      haptic('tick');
      camManager.setRockerDirection(dir);
    };
    const stop = () => {
      btn.classList.remove('held');
      if (camManager.rockerDirection === dir) camManager.setRockerDirection(0);
    };
    btn.addEventListener('pointerdown', start);
    btn.addEventListener('pointerup', stop);
    btn.addEventListener('pointercancel', stop);
    btn.addEventListener('pointerleave', stop);
  }
  bindServoRocker('btnServoWide', -1);
  bindServoRocker('btnServoTele', +1);

  $('btnFlipCam').addEventListener('click', async () => {
    haptic('confirm');
    await camManager.toggleFacing();
  });

  // ==================== NATIVE MEDIASTORE GALLERY SAVE HELPER ====================
  function saveDataUrlToDevice(dataUrl, mimeType, fileName) {
    const commaIdx = dataUrl.indexOf(',');
    const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;

    if (window.HLNative && typeof window.HLNative.saveMediaBase64 === 'function') {
      try {
        const savedUri = window.HLNative.saveMediaBase64(base64, mimeType, fileName);
        if (savedUri && !savedUri.startsWith('__ERROR__')) {
          showToast(`Saved to Android Gallery (${fileName})`);
          return true;
        }
      } catch (_) { /* fallback below */ }
    }

    // Browser download fallback
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast(`Downloaded ${fileName}`);
    return true;
  }

  // ==================== PHOTO CAPTURE & VIDEO RECORDING ====================
  let latestFrameParams = null;

  async function capturePhoto() {
    haptic('confirm');
    const flash = $('shutterFlash');
    flash.classList.add('active');
    setTimeout(() => flash.classList.remove('active'), 110);

    const dims = getOutputDimensions(1440); // High-res still output (e.g. 1440x1920)
    const fp = latestFrameParams;
    let dataUrl;
    if (fp && fp.sourceElem) {
      const safeScale = horizonEngine.compute360SafeScale(fp.srcW, fp.srcH, dims.w, dims.h);
      const hiCanvas = colorRenderer.captureFullResolutionCanvas(fp.sourceElem, fp.srcW, fp.srcH, {
        outW: dims.w,
        outH: dims.h,
        safeScale360: safeScale,
        digitalZoomFactor: fp.digitalZoomFactor,
        counterRotateRad: fp.counterRotateRad,
        eisX: fp.eisX,
        eisY: fp.eisY,
        mirrorFront: fp.mirrorFront,
        forceNeutral: false
      });
      dataUrl = hiCanvas.toDataURL('image/jpeg', 0.94);
    } else {
      dataUrl = vfCanvas.toDataURL('image/jpeg', 0.94);
    }

    const fileName = `HLcam_${Date.now()}.jpg`;
    const item = {
      id: Date.now(),
      type: 'photo',
      originalUrl: dataUrl,
      enhancedUrl: null,
      mime: 'image/jpeg',
      name: fileName,
      width: dims.w,
      height: dims.h,
      diagnosis: null
    };
    state.mediaItems.unshift(item);
    state.selectedMediaIdx = 0;
    updateGalleryThumb(dataUrl);

    // Automatically save Horizon-Locked photo to Android Gallery!
    if (window.HLNative && typeof window.HLNative.saveMediaBase64 === 'function') {
      const b64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
      try { window.HLNative.saveMediaBase64(b64, 'image/jpeg', fileName); } catch (_) {}
      showToast('Horizon-Locked Photo Saved • Tap AI to Enhance');
    } else {
      showToast('Photo Captured • Tap AI Enhance to upscale with RDN-ESRGAN');
    }

    if (state.autoPromptAi) {
      openAiStudioModal(0);
    }
  }

  async function toggleVideoRecording() {
    if (state.isRecording) {
      haptic('confirm');
      if (state.mediaRecorder && state.mediaRecorder.state !== 'inactive') {
        state.mediaRecorder.stop();
      }
      return;
    }

    haptic('confirm');
    try {
      const canvasStream = vfCanvas.captureStream(60);
      // Optionally merge microphone audio if user granted audio without blocking video if mic missing
      try {
        const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        audioStream.getAudioTracks().forEach(t => canvasStream.addTrack(t));
      } catch (_) { /* silent video ok */ }

      const mimeCandidates = [
        'video/mp4;codecs=avc1',
        'video/mp4',
        'video/webm;codecs=vp9',
        'video/webm;codecs=vp8',
        'video/webm'
      ];
      let chosenMime = '';
      for (const m of mimeCandidates) {
        if (window.MediaRecorder && MediaRecorder.isTypeSupported(m)) {
          chosenMime = m;
          break;
        }
      }

      state.recChunks = [];
      const rec = chosenMime
        ? new MediaRecorder(canvasStream, { mimeType: chosenMime, videoBitsPerSecond: 14_000_000 })
        : new MediaRecorder(canvasStream);

      rec.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) state.recChunks.push(ev.data);
      };

      rec.onstop = () => {
        // Stop any temporary mic tracks
        canvasStream.getAudioTracks().forEach(t => t.stop());
        clearInterval(state.recTimerInterval);
        state.isRecording = false;
        $('btnShutter').classList.remove('recording');
        $('recTimerPill').classList.add('hidden');

        const finalMime = rec.mimeType || 'video/webm';
        const ext = finalMime.includes('mp4') ? 'mp4' : 'webm';
        const blob = new Blob(state.recChunks, { type: finalMime });
        const blobUrl = URL.createObjectURL(blob);
        const thumbSnap = vfCanvas.toDataURL('image/jpeg', 0.8);
        const fileName = `HLcam_360Lock_${Date.now()}.${ext}`;

        const item = {
          id: Date.now(),
          type: 'video',
          originalUrl: blobUrl,
          thumbUrl: thumbSnap,
          blob,
          mime: finalMime,
          name: fileName
        };
        state.mediaItems.unshift(item);
        state.selectedMediaIdx = 0;
        updateGalleryThumb(thumbSnap);

        // Save directly to Android Movies/HLcam gallery if running natively
        if (window.HLNative && typeof window.HLNative.saveMediaBase64 === 'function') {
          const reader = new FileReader();
          reader.onloadend = () => {
            const res = String(reader.result || '');
            const b64 = res.slice(res.indexOf(',') + 1);
            try { window.HLNative.saveMediaBase64(b64, finalMime, fileName); } catch (_) {}
            showToast(`360° Locked Video Saved (${fileName})`);
          };
          reader.readAsDataURL(blob);
        } else {
          showToast('360° Horizon-Locked Video Recorded! Tap thumbnail to play/save');
        }
      };

      rec.start(250);
      state.mediaRecorder = rec;
      state.isRecording = true;
      state.recStartMs = Date.now();
      $('btnShutter').classList.add('recording');
      $('recTimerPill').classList.remove('hidden');
      $('recTimerText').textContent = '00:00';

      state.recTimerInterval = setInterval(() => {
        const sec = Math.floor((Date.now() - state.recStartMs) / 1000);
        const mm = String(Math.floor(sec / 60)).padStart(2, '0');
        const ss = String(sec % 60).padStart(2, '0');
        $('recTimerText').textContent = `${mm}:${ss}`;
      }, 250);
    } catch (err) {
      showToast('Video recording unsupported in this browser context');
    }
  }

  $('btnShutter').addEventListener('click', () => {
    if (state.activeTab === 'video') toggleVideoRecording();
    else capturePhoto();
  });

  function updateGalleryThumb(imgSrc) {
    const img = $('galleryThumbImg');
    img.src = imgSrc;
    img.classList.remove('hidden');
    $('galleryEmptyIcon').classList.add('hidden');
  }

  // ==================== REAL AI PHOTO ENHANCER STUDIO ====================
  function openAiStudioModal(idx = state.selectedMediaIdx) {
    haptic('tick');
    if (idx < 0 && state.mediaItems.length > 0) idx = 0;
    state.selectedMediaIdx = idx;
    $('aiStudioModal').classList.remove('hidden');
    renderStudioView();
  }

  function renderStudioView() {
    const strip = $('studioFilmstrip');
    strip.innerHTML = '';
    state.mediaItems.forEach((m, i) => {
      const div = document.createElement('div');
      div.className = 'film-item' + (i === state.selectedMediaIdx ? ' active' : '');
      const img = document.createElement('img');
      img.src = m.enhancedUrl || m.thumbUrl || m.originalUrl;
      div.appendChild(img);
      div.addEventListener('click', () => {
        state.selectedMediaIdx = i;
        renderStudioView();
      });
      strip.appendChild(div);
    });

    const item = state.mediaItems[state.selectedMediaIdx];
    if (!item) {
      $('studioEmptyPlaceholder').classList.remove('hidden');
      $('compareViewport').classList.add('hidden');
      $('studioVideoPlayer').classList.add('hidden');
      $('aiDiagnosisCard').classList.add('hidden');
      return;
    }

    $('studioEmptyPlaceholder').classList.add('hidden');

    if (item.type === 'video') {
      $('compareViewport').classList.add('hidden');
      $('studioVideoPlayer').classList.remove('hidden');
      $('studioVideoPlayer').src = item.originalUrl;
      $('btnRunRealAi').classList.add('hidden');
      $('btnSendStudioToChat').classList.add('hidden');
      $('aiDiagnosisCard').classList.add('hidden');
      return;
    }

    $('studioVideoPlayer').classList.add('hidden');
    $('studioVideoPlayer').pause();
    $('compareViewport').classList.remove('hidden');
    $('btnRunRealAi').classList.remove('hidden');
    $('btnSendStudioToChat').classList.remove('hidden');

    $('imgCompareBefore').src = item.originalUrl;
    $('imgCompareAfter').src = item.enhancedUrl || item.originalUrl;
    $('tagEnhancedRight').textContent = item.enhancedUrl ? 'REAL AI 2× NEURAL' : 'PREVIEW (TAP ENHANCE)';
    setCompareSplit(item.enhancedUrl ? 50 : 0);

    if (item.diagnosis) {
      $('aiDiagnosisCard').classList.remove('hidden');
      $('aiDiagnosisText').textContent = item.diagnosis;
    } else {
      $('aiDiagnosisCard').classList.add('hidden');
    }
  }

  function setCompareSplit(pct) {
    state.compareSplitPct = Math.max(0, Math.min(100, pct));
    $('compareBeforeClip').style.clipPath = `inset(0 ${100 - state.compareSplitPct}% 0 0)`;
    $('compareDivider').style.left = `${state.compareSplitPct}%`;
  }

  const compareVp = $('compareViewport');
  let draggingCompare = false;
  compareVp.addEventListener('pointerdown', (e) => {
    draggingCompare = true;
    const rect = compareVp.getBoundingClientRect();
    setCompareSplit(((e.clientX - rect.left) / rect.width) * 100);
  });
  window.addEventListener('pointermove', (e) => {
    if (!draggingCompare) return;
    const rect = compareVp.getBoundingClientRect();
    setCompareSplit(((e.clientX - rect.left) / rect.width) * 100);
  });
  window.addEventListener('pointerup', () => { draggingCompare = false; });

  $('btnOpenAiStudio').addEventListener('click', () => openAiStudioModal());
  $('btnGalleryThumb').addEventListener('click', () => openAiStudioModal());
  $('btnCloseStudio').addEventListener('click', () => {
    $('studioVideoPlayer').pause();
    $('aiStudioModal').classList.add('hidden');
  });

  $('btnShootSampleNow').addEventListener('click', async () => {
    await capturePhoto();
    renderStudioView();
  });

  $('btnStudioImport').addEventListener('click', () => $('studioImportInput').click());
  $('studioImportInput').addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      state.mediaItems.unshift({
        id: Date.now(),
        type: 'photo',
        originalUrl: dataUrl,
        enhancedUrl: null,
        mime: file.type || 'image/jpeg',
        name: `HLcam_AI_${Date.now()}.jpg`,
        diagnosis: null
      });
      state.selectedMediaIdx = 0;
      updateGalleryThumb(dataUrl);
      renderStudioView();
    };
    reader.readAsDataURL(file);
  });

  document.querySelectorAll('#aiTierGroup .seg-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      haptic('tick');
      state.aiTier = btn.dataset.tier;
      document.querySelectorAll('#aiTierGroup .seg-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.tier === state.aiTier);
      });
    });
  });

  $('btnRunRealAi').addEventListener('click', async () => {
    const item = state.mediaItems[state.selectedMediaIdx];
    if (!item || item.type !== 'photo') return;
    if (window.HLPhotoEnhancer.busy) return;

    haptic('confirm');
    const progBox = $('aiProgressBox');
    const progBar = $('aiProgressBar');
    const progTxt = $('aiProgressText');
    const progPct = $('aiProgressPct');
    progBox.classList.remove('hidden');
    $('btnRunRealAi').disabled = true;

    try {
      const img = new Image();
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
        img.src = item.originalUrl;
      });

      const res = await window.HLPhotoEnhancer.enhance(img, {
        tier: state.aiTier,
        onProgress: (pct, label) => {
          progBar.style.width = `${pct}%`;
          progPct.textContent = `${pct}%`;
          progTxt.textContent = label;
        }
      });

      item.enhancedUrl = res.dataUrl;
      item.width = res.width;
      item.height = res.height;
      item.diagnosis = `${res.recipe.summary} • Output: ${res.width}×${res.height} (${res.modelArchitecture}, ${res.backend.toUpperCase()} backend)`;
      updateGalleryThumb(res.dataUrl);
      renderStudioView();
      setCompareSplit(50);
      haptic('confirm');
      showToast('Real AI Neural Enhancement Complete! Drag slider to compare');
    } catch (err) {
      showToast('AI Enhancement error: ' + (err && err.message ? err.message : err));
    } finally {
      $('btnRunRealAi').disabled = false;
      setTimeout(() => progBox.classList.add('hidden'), 700);
    }
  });

  $('btnSaveMedia').addEventListener('click', () => {
    const item = state.mediaItems[state.selectedMediaIdx];
    if (!item) return;
    haptic('confirm');
    if (item.type === 'video' && item.blob) {
      const reader = new FileReader();
      reader.onloadend = () => {
        saveDataUrlToDevice(String(reader.result), item.mime, item.name);
      };
      reader.readAsDataURL(item.blob);
    } else {
      const url = item.enhancedUrl || item.originalUrl;
      const fname = item.enhancedUrl ? item.name.replace('.jpg', '_AI_2x.jpg') : item.name;
      saveDataUrlToDevice(url, 'image/jpeg', fname);
    }
  });

  $('btnSendStudioToChat').addEventListener('click', () => {
    const item = state.mediaItems[state.selectedMediaIdx];
    if (!item || item.type !== 'photo') return;
    $('aiStudioModal').classList.add('hidden');
    attachImageToChat(item.enhancedUrl || item.originalUrl);
    switchTab('chat');
    $('chatInput').focus();
  });

  // ==================== SETTINGS MODAL ====================
  $('btnOpenSettings').addEventListener('click', () => {
    haptic('tick');
    renderMaterialYouSettings();
    $('settingsModal').classList.remove('hidden');
  });
  $('btnCloseSettings').addEventListener('click', () => $('settingsModal').classList.add('hidden'));

  document.querySelectorAll('#themeModeGroup .seg-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      haptic('tick');
      window.HLMaterialYou.setThemeMode(btn.dataset.tmode);
      renderMaterialYouSettings();
    });
  });

  document.querySelectorAll('#aspectRatioGroup .seg-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      haptic('tick');
      state.aspectRatio = btn.dataset.aspect;
      localStorage.setItem('hlcam_aspect', state.aspectRatio);
      renderMaterialYouSettings();
      showToast(`Frame Aspect Ratio: ${state.aspectRatio}`);
    });
  });

  $('chkAutoAiPrompt').addEventListener('change', (e) => {
    state.autoPromptAi = !!e.target.checked;
    localStorage.setItem('hlcam_auto_ai', state.autoPromptAi ? '1' : '0');
  });

  $('btnCalibrateLevel').addEventListener('click', () => {
    haptic('confirm');
    const trimDeg = horizonEngine.calibrateZero();
    showToast(`Horizon calibrated (${trimDeg >= 0 ? '+' : ''}${trimDeg.toFixed(1)}° trim)`);
  });

  $('btnResetCal').addEventListener('click', () => {
    haptic('tick');
    horizonEngine.resetCalibration();
    showToast('Factory 0.0° gravity reference restored');
  });

  // ==================== DESTINATION 3: FREE KEYLESS AI CHATBOT ====================
  const chatMessagesEl = $('chatMessages');
  const chatInputEl = $('chatInput');

  $('chatModelSelect').value = window.HLChatbot.model;
  $('chatModelSelect').addEventListener('change', (e) => {
    window.HLChatbot.setModel(e.target.value);
    showToast(`AI Chat model: ${e.target.options[e.target.selectedIndex].text}`);
  });

  function compactImageDataUrlForChat(srcDataUrl) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 640 / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.max(64, Math.round(img.width * scale));
        c.height = Math.max(64, Math.round(img.height * scale));
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = () => resolve(srcDataUrl);
      img.src = srcDataUrl;
    });
  }

  async function attachImageToChat(dataUrl) {
    const compact = await compactImageDataUrlForChat(dataUrl);
    state.chatPendingImage = compact;
    $('chatAttachmentThumb').src = compact;
    $('chatAttachmentBar').classList.remove('hidden');
  }

  $('btnRemoveChatAttachment').addEventListener('click', () => {
    state.chatPendingImage = null;
    $('chatAttachmentBar').classList.add('hidden');
  });

  $('btnAttachPhotoChat').addEventListener('click', () => {
    // If user already shot a photo in HLcam and none is attached yet, offer gallery picker or attach latest
    $('chatFileInput').click();
  });

  $('chatFileInput').addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => attachImageToChat(String(reader.result));
    reader.readAsDataURL(file);
  });

  function appendChatBubble(role, text, imgUrl = null) {
    const div = document.createElement('div');
    div.className = `chat-bubble ${role}`;
    div.dir = 'auto';
    if (imgUrl) {
      const img = document.createElement('img');
      img.className = 'chat-inline-img';
      img.src = imgUrl;
      div.appendChild(img);
    }
    const span = document.createElement('span');
    span.textContent = text;
    div.appendChild(span);
    chatMessagesEl.appendChild(div);
    chatMessagesEl.scrollTop = chatMessagesEl.scrollHeight;
    return div;
  }

  async function handleSendChat(overridePrompt = null) {
    const text = overridePrompt !== null ? overridePrompt : chatInputEl.value.trim();
    const attached = state.chatPendingImage;
    if (!text && !attached) return;
    if (window.HLChatbot.busy) return;

    haptic('tick');
    chatInputEl.value = '';
    state.chatPendingImage = null;
    $('chatAttachmentBar').classList.add('hidden');

    appendChatBubble('user', text || 'Analyze this photo for me.', attached);
    const thinkingBubble = appendChatBubble('assistant', 'Thinking…');

    const reply = await window.HLChatbot.sendMessage(text, attached);
    thinkingBubble.querySelector('span').textContent = reply.text;
    chatMessagesEl.scrollTop = chatMessagesEl.scrollHeight;
  }

  $('btnSendChat').addEventListener('click', () => handleSendChat());
  chatInputEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendChat();
    }
  });

  document.querySelectorAll('.prompt-suggestion').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (btn.dataset.attachLatest === '1') {
        const latestPhoto = state.mediaItems.find(m => m.type === 'photo');
        if (latestPhoto) {
          await attachImageToChat(latestPhoto.enhancedUrl || latestPhoto.originalUrl);
        } else {
          await capturePhoto();
          const p = state.mediaItems[0];
          if (p) await attachImageToChat(p.originalUrl);
        }
      }
      handleSendChat(btn.dataset.prompt);
    });
  });

  $('btnClearChat').addEventListener('click', () => {
    haptic('tick');
    window.HLChatbot.clearHistory();
    chatMessagesEl.querySelectorAll('.chat-bubble').forEach(b => b.remove());
    showToast('Chat history cleared');
  });

  // Android Hardware Back Button hook called from MainActivity.onBackPressed()
  window.__hlcamBack = function () {
    if (!$('aiStudioModal').classList.contains('hidden')) {
      $('studioVideoPlayer').pause();
      $('aiStudioModal').classList.add('hidden');
      return true;
    }
    if (!$('settingsModal').classList.contains('hidden')) {
      $('settingsModal').classList.add('hidden');
      return true;
    }
    if (state.activeTab === 'chat') {
      switchTab('photo');
      return true;
    }
    return false;
  };

  window.__hlcamOnResume = function () {
    window.HLMaterialYou.apply();
  };

  // ==================== 60/120FPS REAL-TIME HORIZON-LOCK RENDER LOOP ====================
  const scannerPillEl = $('horizonScannerPill');
  const scannerTextEl = $('horizonScannerText');
  const rollChipEl = $('rollReadoutChip');
  const needleEl = $('reticlePhoneNeedle');
  const lensBadgeEl = $('activeLensBadge');

  function renderLoop(nowMs) {
    requestAnimationFrame(renderLoop);

    // Pause heavy camera shader when user is fullscreen inside AI Chat tab (and not recording)
    if (state.activeTab === 'chat' && !state.isRecording) {
      return;
    }

    const hl = horizonEngine.update(nowMs);
    const cam = camManager.step(nowMs, hl.phoneRollDeg * Math.PI / 180);
    const dims = getOutputDimensions(960);

    const safeScale360 = horizonEngine.compute360SafeScale(cam.srcW, cam.srcH, dims.w, dims.h);
    const stab = window.HLStabilizer.update(nowMs, horizonEngine, dims.w, dims.h, cam.currentZoom);

    latestFrameParams = {
      sourceElem: cam.sourceElem,
      srcW: cam.srcW,
      srcH: cam.srcH,
      digitalZoomFactor: cam.digitalZoomFactor,
      counterRotateRad: hl.counterRotateRad,
      eisX: hl.eisX,
      eisY: hl.eisY,
      mirrorFront: cam.mirrorFront
    };

    colorRenderer.renderFrame(cam.sourceElem, cam.srcW, cam.srcH, {
      outW: dims.w,
      outH: dims.h,
      safeScale360,
      digitalZoomFactor: cam.digitalZoomFactor * stab.crop,
      counterRotateRad: hl.counterRotateRad,
      eisX: hl.eisX + stab.x,
      eisY: hl.eisY + stab.y,
      motionX: stab.mx,
      motionY: stab.my,
      mirrorFront: cam.mirrorFront,
      forceNeutral: false
    });

    // Update live HUD telemetry
    updateZoomUiControls(cam.currentZoom);
    lensBadgeEl.textContent = cam.lensLabel;

    if (cam.lensRole !== lastZoomRoleNotified) {
      lastZoomRoleNotified = cam.lensRole;
      if (cam.lensRole === 'ultrawide') showToast('Switched to Physical Ultrawide Lens (0.6x)');
      else if (cam.lensRole === 'telephoto') showToast('Switched to Physical Telephoto Lens (>5.0x)');
    }

    const spd = Math.round(hl.angularSpeedDeg);
    if (hl.mode === 'auto') {
      scannerTextEl.textContent = `360° AUTO • ${hl.autoRegime} · ${spd}°/s`;
      scannerPillEl.classList.toggle('fast-active', hl.autoRegime === 'FAST');
    } else if (hl.mode === 'fast') {
      scannerTextEl.textContent = `360° FAST WHIP · ${spd}°/s`;
      scannerPillEl.classList.add('fast-active');
    } else if (hl.mode === 'smooth') {
      scannerTextEl.textContent = `360° SMOOTH GIMBAL · ${spd}°/s`;
      scannerPillEl.classList.remove('fast-active');
    } else {
      scannerTextEl.textContent = `HORIZON UNLOCKED · ${hl.phoneRollDeg.toFixed(1)}°`;
      scannerPillEl.classList.remove('fast-active');
    }

    const sign = hl.phoneRollDeg >= 0 ? '+' : '';
    if (hl.locked) {
      rollChipEl.textContent = `Phone ${sign}${hl.phoneRollDeg.toFixed(1)}° → 0.0° LOCKED`;
    } else {
      rollChipEl.textContent = `Phone ${sign}${hl.phoneRollDeg.toFixed(1)}° (Unlocked)`;
    }

    needleEl.style.transform = `rotate(${(-hl.phoneRollDeg).toFixed(1)}deg)`;
    if (horizonEngine.simEnabled && horizonEngine.simAutoSweep) {
      $('simRollSlider').value = String(Math.round(horizonEngine.simAngleDeg));
      $('simAngleVal').textContent = `${Math.round(horizonEngine.simAngleDeg)}°`;
    }
  }

  // Bootstrap!
  renderPhotoPresetsCarousel();
  camManager.start().then(() => {
    // If running in desktop/web preview with no physical IMU, gently enable simulator hint only if desired
    setTimeout(() => {
      if (!horizonEngine.hasHardwareImu && camManager.usingSyntheticFeed) {
        $('simRigPanel').classList.remove('hidden');
        $('btnToggleSim').classList.add('active');
      }
    }, 900);
  });
  requestAnimationFrame(renderLoop);
})();
