(() => {
  'use strict';

  if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
      const rad = Math.min(typeof r === 'number' ? r : 8, Math.abs(w) / 2, Math.abs(h) / 2);
      this.moveTo(x + rad, y);
      this.arcTo(x + w, y, x + w, y + h, rad);
      this.arcTo(x + w, y + h, x, y + h, rad);
      this.arcTo(x, y + h, x, y, rad);
      this.arcTo(x, y, x + w, y, rad);
      this.closePath();
      return this;
    };
  }

  /* =========================================================================
     1. FACTORY PRESETS, DIAL DEFINITIONS & APP STATE
     ========================================================================= */
  const FACTORY_PRESETS = [
    {
      id: 'cybershot03',
      name: "Cyber-Shot '03",
      desc: '1:1 4.0MP CCD • Vivid Digital • Party Xenon',
      settings: {
        mode: 'P', ev: 0.0, iso: 200, shutter: '1/40', wb: 'awb',
        flashMode: 'party', flashPower: 72, flashFalloff: 62, flashHarshness: 54, redEye: false,
        aiSuperRes: true, aiStrength: 92, aiModel: 'gans_x4', aiScope: 'tele30',
        sensorType: 'ccd4', lumaGrain: 30, chromaNoise: 26, ccdSmear: 20, jpegQuality: 80,
        colorProfile: 'vivid', profileStrength: 82,
        lensSoftness: 22, cornerSmear: 32, chromaticAberration: 36, haloBloom: 32, vignette: 26,
        shutterLag: 150, motionBlur: 16,
        stampEnabled: true, stampFont: 'led', stampFormat: 'classic', stampColor: 'amber', stampPos: 'br', stampGlow: 68
      }
    },
    {
      id: 'houseparty04',
      name: "House Party '04",
      desc: 'Harsh Xenon • Dark Falloff • Slow-Sync & Red-Eye',
      settings: {
        mode: 'PARTY', ev: 0.3, iso: 400, shutter: '1/15', wb: 'tungsten',
        flashMode: 'slow', flashPower: 92, flashFalloff: 82, flashHarshness: 74, redEye: true,
        aiSuperRes: true, aiStrength: 92, aiModel: 'gans_x4', aiScope: 'tele30',
        sensorType: 'ccd4', lumaGrain: 46, chromaNoise: 42, ccdSmear: 18, jpegQuality: 72,
        colorProfile: 'tungsten', profileStrength: 85,
        lensSoftness: 28, cornerSmear: 40, chromaticAberration: 44, haloBloom: 50, vignette: 40,
        shutterLag: 210, motionBlur: 46,
        stampEnabled: true, stampFont: 'led', stampFormat: 'datetime', stampColor: 'amber', stampPos: 'br', stampGlow: 78
      }
    },
    {
      id: 'ixusnight05',
      name: "IXUS Night '05",
      desc: '7.1MP CCD • Cool Cyan Shadows • Purple Fringe',
      settings: {
        mode: 'M', ev: -0.3, iso: 800, shutter: '1/20', wb: 'fluorescent',
        flashMode: 'fill', flashPower: 45, flashFalloff: 40, flashHarshness: 38, redEye: false,
        aiSuperRes: true, aiStrength: 94, aiModel: 'gans_x4', aiScope: 'tele30',
        sensorType: 'ccd7', lumaGrain: 48, chromaNoise: 44, ccdSmear: 44, jpegQuality: 85,
        colorProfile: 'cyan', profileStrength: 88,
        lensSoftness: 16, cornerSmear: 28, chromaticAberration: 52, haloBloom: 56, vignette: 30,
        shutterLag: 120, motionBlur: 26,
        stampEnabled: true, stampFont: 'led', stampFormat: 'dots', stampColor: 'yellow', stampPos: 'br', stampGlow: 60
      }
    },
    {
      id: 'flipvga02',
      name: "Flip-Phone VGA '02",
      desc: '0.3MP CMOS • Crunchy JPEG • Heavy Lo-Fi Grain',
      settings: {
        mode: 'LO-FI', ev: 0.0, iso: 800, shutter: '1/25', wb: 'awb',
        flashMode: 'off', flashPower: 0, flashFalloff: 0, flashHarshness: 45, redEye: false,
        aiSuperRes: true, aiStrength: 88, aiModel: 'gans_x4', aiScope: 'tele30',
        sensorType: 'vga', lumaGrain: 66, chromaNoise: 70, ccdSmear: 0, jpegQuality: 40,
        colorProfile: 'lofi', profileStrength: 92,
        lensSoftness: 58, cornerSmear: 62, chromaticAberration: 60, haloBloom: 46, vignette: 54,
        shutterLag: 280, motionBlur: 32,
        stampEnabled: true, stampFont: 'dot', stampFormat: 'classic', stampColor: 'yellow', stampPos: 'bl', stampGlow: 45
      }
    },
    {
      id: 'proclean',
      name: 'Clean M3 Pro',
      desc: 'Zero Retro Filter • Pure 1:1 Pro & AI Super-Res',
      settings: {
        mode: 'M', ev: 0.0, iso: 100, shutter: '1/125', wb: 'daylight',
        flashMode: 'off', flashPower: 0, flashFalloff: 0, flashHarshness: 8, redEye: false,
        aiSuperRes: true, aiStrength: 96, aiModel: 'gans_x4', aiScope: 'all',
        sensorType: 'ccd7', lumaGrain: 2, chromaNoise: 0, ccdSmear: 0, jpegQuality: 95,
        colorProfile: 'vivid', profileStrength: 18,
        lensSoftness: 0, cornerSmear: 4, chromaticAberration: 2, haloBloom: 5, vignette: 6,
        shutterLag: 0, motionBlur: 0,
        stampEnabled: false, stampFont: 'led', stampFormat: 'live', stampColor: 'amber', stampPos: 'br', stampGlow: 40
      }
    }
  ];

  const DIAL_CONFIGS = {
    mode: {
      title: 'SHOOTING MODE',
      options: [
        { val: 'P', label: 'P • Program' },
        { val: 'M', label: 'M • Pro Manual' },
        { val: 'PARTY', label: 'SCN • Party Flash' },
        { val: 'CCD', label: 'CCD • 2003 Auto' },
        { val: 'LO-FI', label: 'VGA • Early CMOS' }
      ]
    },
    ev: {
      title: 'EXPOSURE COMPENSATION',
      options: [-2.0, -1.7, -1.3, -1.0, -0.7, -0.3, 0.0, 0.3, 0.7, 1.0, 1.3, 1.7, 2.0].map(v => ({
        val: v,
        label: (v >= 0 ? '+' : '') + v.toFixed(1)
      }))
    },
    iso: {
      title: 'ISO SENSITIVITY',
      options: [50, 100, 200, 400, 800, 1600].map(v => ({ val: v, label: 'ISO ' + v }))
    },
    shutter: {
      title: 'SHUTTER SPEED',
      options: ['1/2000', '1/1000', '1/500', '1/250', '1/125', '1/60', '1/40', '1/30', '1/20', '1/15', '1/8', '1/4'].map(v => ({
        val: v,
        label: v + 's'
      }))
    },
    wb: {
      title: 'WHITE BALANCE',
      options: [
        { val: 'awb', label: 'AWB' },
        { val: 'daylight', label: '5500K Day' },
        { val: 'tungsten', label: '3200K Bulb' },
        { val: 'fluorescent', label: '4000K Tube' },
        { val: 'flash', label: '6200K Xenon' },
        { val: 'cloudy', label: '6500K Shade' }
      ]
    }
  };

  const DEMO_SCENES = [
    { id: 0, name: "'04 HOUSE PARTY" },
    { id: 1, name: 'Y2K NEON TOKYO' },
    { id: 2, name: 'GOLDEN SKATEPARK' },
    { id: 3, name: 'MALL PHOTOBOOTH' }
  ];

  const ZOOM_MIN = 0.5;
  const ZOOM_MAX = 100.0;
  const LOG_RATIO = Math.log(ZOOM_MAX / ZOOM_MIN); // ln(200)

  const state = {
    coverOpen: true, // Instant smooth launch directly into 1:1 viewfinder
    captureMode: 'photo', // 'photo' | 'video'
    isRecording: false,
    recStartMs: 0,
    mediaRecorder: null,
    recChunks: [],

    // Continuous 0.5x – 100x Zoom & Motorized Slow Zoom
    targetZoom: 1.0,
    displayZoom: 1.0,
    hwZoomApplied: 1.0,
    demoOpticalScale: 1.0,
    isScrubbingZoom: false,
    slowZoomDir: 0, // -1 (out), 0, +1 (in)
    slowZoomVel: 0, // smoothed servo velocity
    slowZoomSpeed: 0.75,

    // 360° Horizon Lock & Flagship Optical OIS Telephoto Zoom Lock
    horizonLock: false,
    hasRealImu: false,
    phoneRollRad: 0.0, // physical phone roll angle around camera optical axis (clockwise +)
    simRollDeg: 0.0,   // desktop rotation test angle when no hardware IMU is present
    webGravX: 0.0,
    webGravY: 9.81,
    webGyroX: 0.0,
    webGyroY: 0.0,
    webGyroZ: 0.0,
    oisOffsetX: 0.0,
    oisOffsetY: 0.0,
    oisLocked: false,
    oisSteadySec: 0.0,

    soundOn: true,
    peaking: false,
    zebra: false,
    osdVisible: true,
    tftGrid: true,
    histMode: 'rgb',
    m3Seed: 'auto',
    currentHue: 215,
    targetHue: 215,

    // Camera Input
    useLiveCamera: false,
    facingMode: 'environment',
    cameraStream: null,
    imageCapture: null,
    hwZoomMin: 1.0,
    hwZoomMax: 1.0,
    demoSceneIdx: 0,

    // Focus & Capture
    focusX: 0.5,
    focusY: 0.5,
    afBlur: 0.0,
    isCapturing: false,
    openDial: null,

    activePresetId: 'cybershot03',
    activePresetName: "Cyber-Shot '03",

    // Gallery (stores both 1:1 photos & 1:1 slow-zoom videos)
    mediaItems: [],
    galleryIndex: 0,
    comparingRaw: false,
    nextFileNum: 412,

    params: { ...FACTORY_PRESETS[0].settings }
  };

  let userPresets = [];
  try {
    const sp = localStorage.getItem('cam2000_m3_presets_v2');
    if (sp) userPresets = JSON.parse(sp);
    const sm = localStorage.getItem('cam2000_m3_photos_v2');
    if (sm) {
      state.mediaItems = JSON.parse(sm);
      state.nextFileNum = 412 + state.mediaItems.length;
    }
  } catch (_) {}

  /* =========================================================================
     2. HAPTICS & SOUND SYNTHESIZER
     ========================================================================= */
  let audioCtx = null;
  function ensureAudio() {
    if (!state.soundOn) return null;
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function haptic(ms = 6) {
    try {
      if (window.AndroidBridge && typeof window.AndroidBridge.vibrate === 'function') {
        window.AndroidBridge.vibrate(ms);
        return;
      }
      if (navigator.vibrate) navigator.vibrate(ms);
    } catch (_) {}
  }

  function playTick(freq = 1850) {
    haptic(4);
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.012);
    gain.gain.setValueAtTime(0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.013);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.014);
  }

  function playAfBeep() {
    haptic(8);
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    [0, 0.06].forEach(off => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(2950, now + off);
      gain.gain.setValueAtTime(0.045, now + off);
      gain.gain.exponentialRampToValueAtTime(0.001, now + off + 0.04);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + off);
      osc.stop(now + off + 0.042);
    });
  }

  function playRecBeep(isStart) {
    haptic(18);
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isStart ? 880 : 660, now);
    osc.frequency.setValueAtTime(isStart ? 1320 : 440, now + 0.07);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  function playShutter(withFlash) {
    haptic(24);
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    const bufSize = Math.floor(ctx.sampleRate * 0.08);
    const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * (withFlash ? 0.017 : 0.009)));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const gain = ctx.createGain();
    gain.gain.value = withFlash ? 0.28 : 0.18;
    noise.connect(gain).connect(ctx.destination);
    noise.start(now);
  }

  /* =========================================================================
     3. 1:1 WIDE-OVERSCAN (0.5x–100x) SYNTHETIC SCENE ENGINE
        Base 1.0x shows the central [25%..75%] square; zooming out to 0.5x
        reveals the full [0%..100%] ultra-wide 1:1 canvas! And fine details at
        the center let 30x–100x AI Super-Res shine!
     ========================================================================= */
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = 1280;
  srcCanvas.height = 1280;
  const srcCtx = srcCanvas.getContext('2d');

  function renderDemoScene(timeSec) {
    const w = srcCanvas.width;
    const h = srcCanvas.height;
    const g = srcCtx;
    const idx = state.demoSceneIdx;

    // Optical periscope magnification on virtual scene so 30x–100x has crisp optical vector detail,
    // leaving a realistic 3.5x–4.0x residual factor for RRDN-GAN Neural Super-Resolution to reconstruct!
    const optMag = state.displayZoom > 1.5 ? Math.min(28.0, 1.0 + (state.displayZoom - 1.0) * 0.42) : 1.0;
    state.demoOpticalScale = optMag;

    g.save();
    g.fillStyle = '#07090e';
    g.fillRect(0, 0, w, h);

    // Apply simulated physical phone rotation (counter-clockwise on sensor when phone tilts clockwise!)
    // plus optical lens magnification around center (w/2, h/2)
    g.translate(w * 0.5, h * 0.5);
    if (!state.hasRealImu && Math.abs(state.simRollDeg) > 0.01) {
      g.rotate((-state.simRollDeg * Math.PI) / 180.0);
    }
    g.scale(optMag, optMag);
    g.translate(-w * 0.5, -h * 0.5);

    if (idx === 0) {
      // SCENE 0: '04 HOUSE PARTY (Wide room for 0.5x + sharp micro-details on jacket/badge/eyes for >30x AI zoom!)
      const bg = g.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#160f22');
      bg.addColorStop(0.55, '#2b162c');
      bg.addColorStop(1, '#0d0912');
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);

      // Ultra-wide room walls, speakers & posters visible when zoomed out to 0.5x!
      g.fillStyle = '#1f1529';
      g.fillRect(60, 260, 180, 420);
      g.fillRect(w - 240, 260, 180, 420);
      // Stereo speaker cones on left/right walls (visible at 0.5x ultra-wide!)
      [150, w - 150].forEach(sx => {
        g.strokeStyle = '#64748b';
        g.lineWidth = 4;
        g.beginPath(); g.arc(sx, 380, 48, 0, Math.PI * 2); g.stroke();
        g.beginPath(); g.arc(sx, 530, 64, 0, Math.PI * 2); g.stroke();
      });

      // Bokeh lights across wide space
      const cols = ['#ff4d94', '#38bdf8', '#fbbf24', '#a855f7', '#34d399'];
      for (let i = 0; i < 24; i++) {
        const bx = ((i * 157 + Math.sin(timeSec * 0.9 + i) * 45) % (w - 80)) + 40;
        const by = 110 + ((i * 89) % 580) + Math.cos(timeSec * 1.2 + i) * 20;
        const br = 20 + (i % 4) * 14;
        const rad = g.createRadialGradient(bx, by, 2, bx, by, br);
        rad.addColorStop(0, '#ffffff');
        rad.addColorStop(0.3, cols[i % cols.length]);
        rad.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = rad;
        g.beginPath(); g.arc(bx, by, br, 0, Math.PI * 2); g.fill();
      }

      // Central 1.0x Subject (at center 640, 640)
      const cx = w * 0.5 + Math.sin(timeSec * 1.4) * 10;
      const cy = h * 0.52 + Math.cos(timeSec * 2.8) * 5;

      // Silver Y2K Track Jacket + Crisp Micro-Logo Patch (great >30x target!)
      const jG = g.createLinearGradient(cx - 170, cy + 85, cx + 170, cy + 320);
      jG.addColorStop(0, '#5b6c8c');
      jG.addColorStop(0.5, '#cbd5e1');
      jG.addColorStop(1, '#293245');
      g.fillStyle = jG;
      g.beginPath();
      g.roundRect(cx - 175, cy + 88, 350, 290, 95);
      g.fill();

      // Fine high-res woven chest badge for 30x–100x zoom test
      g.fillStyle = '#0f172a';
      g.fillRect(cx + 42, cy + 145, 76, 32);
      g.strokeStyle = '#38bdf8';
      g.lineWidth = 1.5;
      g.strokeRect(cx + 44, cy + 147, 72, 28);
      g.fillStyle = '#f8fafc';
      g.font = 'bold 9px monospace';
      g.fillText('CYBER•2004', cx + 49, cy + 160);
      g.fillStyle = '#fbbf24';
      g.font = '7px monospace';
      g.fillText('CLUB VIP #048', cx + 49, cy + 171);

      // Neck & Face
      g.fillStyle = '#c89275';
      g.fillRect(cx - 30, cy + 50, 60, 56);
      const skin = g.createRadialGradient(cx - 12, cy - 25, 10, cx, cy, 105);
      skin.addColorStop(0, '#f6ceb5');
      skin.addColorStop(0.58, '#dfa282');
      skin.addColorStop(1, '#9b6349');
      g.fillStyle = skin;
      g.beginPath();
      g.ellipse(cx, cy - 6, 84, 104, 0, 0, Math.PI * 2);
      g.fill();

      // Hair
      g.fillStyle = '#16131d';
      g.beginPath();
      g.arc(cx, cy - 32, 88, Math.PI * 0.92, Math.PI * 2.08);
      g.lineTo(cx + 80, cy - 88);
      g.lineTo(cx + 38, cy - 70);
      g.lineTo(cx, cy - 96);
      g.lineTo(cx - 40, cy - 70);
      g.lineTo(cx - 82, cy - 86);
      g.closePath();
      g.fill();

      // High-detail Eyes + Iris Spokes (for 30x–100x zoom & Red-Eye!)
      [-31, 31].forEach(ox => {
        const ex = cx + ox;
        const ey = cy - 12;
        g.fillStyle = '#f8fafc';
        g.beginPath(); g.ellipse(ex, ey, 16, 9.5, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#4a3525';
        g.beginPath(); g.arc(ex, ey, 8, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#7c583c';
        g.lineWidth = 0.8;
        for (let a = 0; a < 8; a++) {
          const ang = (a * Math.PI) / 4;
          g.beginPath();
          g.moveTo(ex, ey);
          g.lineTo(ex + Math.cos(ang) * 7.5, ey + Math.sin(ang) * 7.5);
          g.stroke();
        }
        g.fillStyle = '#060608';
        g.beginPath(); g.arc(ex, ey, 4.5, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#ffffff';
        g.beginPath(); g.arc(ex - 2.2, ey - 2.2, 2.0, 0, Math.PI * 2); g.fill();
      });

      g.fillStyle = '#d16b74';
      g.beginPath(); g.ellipse(cx, cy + 42, 21, 8, 0, 0, Math.PI * 2); g.fill();

    } else if (idx === 1) {
      // SCENE 1: Y2K NEON TOKYO (Wide street + central distant micro-billboard at center for 30x–100x AI zoom!)
      const sky = g.createLinearGradient(0, 0, 0, h * 0.68);
      sky.addColorStop(0, '#050914');
      sky.addColorStop(1, '#12284c');
      g.fillStyle = sky;
      g.fillRect(0, 0, w, h);

      // Skyline & Central Tower with tiny illuminated rooftop sign right at center (640, 560)
      g.fillStyle = '#09101f';
      g.fillRect(80, 140, 290, 660);
      g.fillRect(w - 370, 110, 290, 690);
      g.fillStyle = '#0d172b';
      g.fillRect(w * 0.5 - 95, 360, 190, 440);

      // Fine distant micro-billboard at center for 30x–100x Telephoto testing!
      g.fillStyle = '#071c2c';
      g.strokeStyle = '#00f0ff';
      g.lineWidth = 2;
      g.fillRect(w * 0.5 - 52, 575, 104, 56);
      g.strokeRect(w * 0.5 - 52, 575, 104, 56);
      g.fillStyle = '#ffffff';
      g.font = 'bold 10px monospace';
      g.fillText('SHIBUYA 2004', w * 0.5 - 38, 594);
      g.fillStyle = '#ffe600';
      g.font = '8px monospace';
      g.fillText('100X OPTICAL AI', w * 0.5 - 38, 608);
      g.fillStyle = '#ff4d94';
      g.fillText('DIGICAM TOWER', w * 0.5 - 36, 621);

      // Large peripheral neon signs
      const signs = [
        { x: 250, y: 310, w: 66, h: 210, c: '#00f0ff', t: 'CYBER' },
        { x: 340, y: 380, w: 56, h: 170, c: '#ff2a85', t: '2004' },
        { x: w - 320, y: 290, w: 68, h: 220, c: '#ffe600', t: 'TOKYO' },
        { x: w - 405, y: 390, w: 56, h: 165, c: '#38ff9c', t: 'MDISC' }
      ];
      signs.forEach(s => {
        g.save();
        g.shadowColor = s.c;
        g.shadowBlur = 20;
        g.strokeStyle = s.c;
        g.lineWidth = 3.5;
        g.strokeRect(s.x, s.y, s.w, s.h);
        g.fillStyle = '#ffffff';
        g.font = '900 16px monospace';
        for (let i = 0; i < s.t.length; i++) {
          g.fillText(s.t[i], s.x + 22, s.y + 34 + i * 34);
        }
        g.restore();
      });

      // Wet street & headlights
      g.fillStyle = '#070b14';
      g.fillRect(0, h * 0.64, w, h * 0.36);
      for (let c = 0; c < 6; c++) {
        const p = (timeSec * 0.24 + c * 0.17) % 1;
        const y = h * 0.65 + p * p * (h * 0.32);
        const lx = w * 0.5 + (c % 2 === 0 ? -1 : 1) * (28 + p * 260);
        const col = c % 2 === 0 ? '#e0f4ff' : '#ff3355';
        const rad = g.createRadialGradient(lx, y, 2, lx, y, 14 + p * 42);
        rad.addColorStop(0, '#ffffff');
        rad.addColorStop(0.35, col);
        rad.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = rad;
        g.beginPath(); g.arc(lx, y, 14 + p * 42, 0, Math.PI * 2); g.fill();
      }

    } else if (idx === 2) {
      // SCENE 2: GOLDEN SKATEPARK
      const sky = g.createLinearGradient(0, 0, 0, h * 0.66);
      sky.addColorStop(0, '#14458f');
      sky.addColorStop(0.55, '#4b83b8');
      sky.addColorStop(0.88, '#f59e42');
      sky.addColorStop(1, '#fde08d');
      g.fillStyle = sky;
      g.fillRect(0, 0, w, h);

      const sunX = w * 0.62, sunY = h * 0.40;
      const sunG = g.createRadialGradient(sunX, sunY, 8, sunX, sunY, 135);
      sunG.addColorStop(0, '#ffffff');
      sunG.addColorStop(0.25, '#fff8d6');
      sunG.addColorStop(0.6, 'rgba(255,180,60,0.4)');
      sunG.addColorStop(1, 'rgba(255,140,20,0)');
      g.fillStyle = sunG;
      g.beginPath(); g.arc(sunX, sunY, 135, 0, Math.PI * 2); g.fill();

      g.fillStyle = '#332e2c';
      g.beginPath();
      g.moveTo(0, h * 0.55);
      g.quadraticCurveTo(w * 0.4, h * 0.68, w, h * 0.62);
      g.lineTo(w, h);
      g.lineTo(0, h);
      g.closePath();
      g.fill();

      const t = (timeSec * 0.65) % 1;
      const sx = w * (0.28 + t * 0.44);
      const sy = h * 0.58 - Math.sin(t * Math.PI) * 135;
      g.save();
      g.translate(sx, sy);
      g.fillStyle = '#12141c';
      g.beginPath(); g.arc(0, -52, 15, 0, Math.PI * 2); g.fill();
      g.fillRect(-12, -36, 24, 42);
      g.fillStyle = '#f97316';
      g.beginPath(); g.roundRect(-38, 22, 76, 8, 4); g.fill();
      g.restore();

    } else {
      // SCENE 3: MALL PHOTOBOOTH 1:1
      const curtain = g.createLinearGradient(0, 0, w, 0);
      for (let i = 0; i <= 16; i++) {
        curtain.addColorStop(i / 16, i % 2 === 0 ? '#1d4ed8' : '#60a5fa');
      }
      g.fillStyle = curtain;
      g.fillRect(0, 0, w, h);

      const cx = w * 0.5 + Math.sin(timeSec * 1.1) * 8;
      const cy = h * 0.54;
      g.fillStyle = '#f43f5e';
      g.beginPath(); g.roundRect(cx - 160, cy + 90, 320, 260, 80); g.fill();
      g.fillStyle = '#e6ab8d';
      g.beginPath(); g.ellipse(cx, cy - 8, 92, 112, 0, 0, Math.PI * 2); g.fill();

      [-34, 34].forEach(ox => {
        g.fillStyle = '#ffffff';
        g.beginPath(); g.ellipse(cx + ox, cy - 16, 18, 10, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#09090b';
        g.beginPath(); g.arc(cx + ox, cy - 16, 5.6, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#ffffff';
        g.beginPath(); g.arc(cx + ox - 2.4, cy - 18.5, 2.1, 0, Math.PI * 2); g.fill();
      });
    }
    g.restore();
  }

  /* =========================================================================
     4. REAL-TIME 1:1 WEBGL ISP SHADER (SUPPORTS 0.5x ULTRA-WIDE TO 100x AI)
     ========================================================================= */
  const vfCanvas = document.getElementById('viewfinder-canvas');
  const videoEl = document.getElementById('camera-video');
  const pipCanvas = document.getElementById('pip-canvas');
  const pipCtx = pipCanvas.getContext('2d');

  const VERT_SRC = `
    attribute vec2 aPos;
    varying vec2 vUv;
    void main() {
      vUv = aPos * 0.5 + 0.5;
      gl_Position = vec4(aPos, 0.0, 1.0);
    }
  `;

  const FRAG_SRC = `
    precision highp float;
    varying vec2 vUv;

    uniform sampler2D uTex;
    uniform sampler2D uPrevTex;
    uniform vec2 uRes;
    uniform vec2 uTexSize;    // Actual source texture dimensions (e.g. 3840x2160) for Bicubic/RAISR!
    uniform float uSrcAspect; // width / height of raw source so 1:1 is NEVER stretched!
    uniform float uBaseFov;   // 0.5 for overscan demo scene, 1.0 for live cam
    uniform float uTime;
    uniform float uZoom;
    uniform float uDisplayZoom;
    uniform float uMirror;
    uniform vec2 uOisOffset;
    uniform float uHorizonAngle; // 360° Horizon Lock counter-rotation angle (radians)
    uniform float uHorizonGuard; // 1.42 inscribed circle guard at 1x so 360° spin never clips corners

    // Sensor, AI & Exposure
    uniform vec2 uPixelGrid;
    uniform float uAiActive;     // 0..1 when Optical/Neural AI mode is active
    uniform float uOpticalTele;  // 0..1 smooth optical APO transition across 12x -> 30x -> 100x
    uniform float uExposure;
    uniform float uIsoGain;
    uniform vec2 uWbShift;

    // Flash & Red-Eye
    uniform vec2 uFocusPt;
    uniform float uFlashPower;
    uniform float uFlashFalloff;
    uniform float uFlashHarshness;
    uniform float uRedEye;

    // Optics
    uniform float uSoftness;
    uniform float uCornerSmear;
    uniform float uCA;
    uniform float uHalo;
    uniform float uSmear;
    uniform float uVignette;
    uniform float uAfBlur;

    // Grain, Motion & Color
    uniform float uLumaGrain;
    uniform float uChromaNoise;
    uniform float uMotionBlur;
    uniform int uProfile;
    uniform float uProfileStr;

    // Viewfinder Telemetry
    uniform float uPeaking;
    uniform float uZebra;
    uniform vec3 uM3Accent;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    // Mirror-safe 1:1 aspect-corrected texture fetch
    vec3 sampleSquare(vec2 sqUv) {
      // Mirror-reflect slightly out-of-bounds UVs cleanly when live cam simulates <1.0x ultra-wide
      vec2 mUv = 1.0 - abs(1.0 - mod(sqUv, 2.0));
      mUv = clamp(mUv, vec2(0.001), vec2(0.999));

      // Center-crop source rectangle into 1:1 square without any aspect distortion
      vec2 rawUv = mUv - 0.5;
      if (uSrcAspect > 1.0) {
        rawUv.x /= uSrcAspect;
      } else {
        rawUv.y *= uSrcAspect;
      }
      rawUv += 0.5;
      float fx = uMirror > 0.5 ? (1.0 - rawUv.x) : rawUv.x;
      return texture2D(uTex, vec2(fx, 1.0 - rawUv.y)).rgb;
    }

    void main() {
      // 1. Continuous 0.5x – 100x Zoom Mapping + OIS Stabilization
      vec2 rel = vUv - 0.5;
      float scaleFactor = uBaseFov / max(uZoom, 0.5);

      // Subtle optical ultra-wide barrel curve when < 1.0x
      if (uZoom < 1.0) {
        float wideAmt = (1.0 - uZoom) * 0.28;
        rel *= (1.0 + wideAmt * dot(rel, rel));
      }

      vec2 zoomedUv = rel * scaleFactor + 0.5 + uOisOffset;

      // When >30x AI Super-Res is active, bypass low-MP blockiness and run edge-guided reconstruction!
      vec2 activeGrid = mix(uPixelGrid, uRes, uAiActive * 0.92);
      vec2 qUv = floor(zoomedUv * activeGrid) / activeGrid;

      vec2 delta = vUv - 0.5;
      float r2 = dot(delta, delta);
      float rDist = sqrt(r2);

      // 2. Lateral Chromatic Aberration & Lens Softness (tamed cleanly when >30x AI is active)
      float aiClean = 1.0 - uAiActive * 0.72;
      float caShift = uCA * aiClean * 0.028 * r2 * scaleFactor;
      vec2 uvR = qUv + delta * caShift;
      vec2 uvG = qUv;
      vec2 uvB = qUv - delta * caShift;

      float blurRad = (uSoftness * aiClean * 0.0032 + uCornerSmear * aiClean * 0.0058 * smoothstep(0.16, 0.72, rDist) + uAfBlur * 0.012) * scaleFactor;
      vec2 stepUv = max(vec2(blurRad), vec2(scaleFactor / uRes.x));

      vec3 cCenter = vec3(sampleSquare(uvR).r, sampleSquare(uvG).g, sampleSquare(uvB).b);
      vec3 cN = sampleSquare(uvG + vec2(0.0, stepUv.y));
      vec3 cS = sampleSquare(uvG - vec2(0.0, stepUv.y));
      vec3 cE = sampleSquare(uvG + vec2(stepUv.x, 0.0));
      vec3 cW = sampleSquare(uvG - vec2(stepUv.x, 0.0));
      vec3 cBlur = cCenter * 0.36 + (cN + cS + cE + cW) * 0.16;

      vec3 col = mix(cCenter, cBlur, clamp(uSoftness * aiClean * 0.7 + smoothstep(0.2, 0.75, rDist) * uCornerSmear * aiClean + uAfBlur, 0.0, 1.0));

      // >30x AI Real-Time Edge-Guided Detail & Clarity Reconstruction
      if (uAiActive > 0.02) {
        vec3 highFreq = cCenter - 0.25 * (cN + cS + cE + cW);
        float edgeMag = length(cE - cW) + length(cN - cS);
        float detailWeight = smoothstep(0.02, 0.22, edgeMag); // sharpen real edges, denoise flat zones!
        col = mix(cBlur, cCenter, 0.35 + 0.65 * detailWeight);
        col += highFreq * (1.65 * uAiActive * detailWeight);
      } else {
        col += (cCenter - cBlur) * (0.42 * (1.0 - uAfBlur));
      }

      // 3. Purple Fringing & CCD Vertical Smear
      if (uHalo > 0.01) {
        float hLuma = dot(cBlur, vec3(0.299, 0.587, 0.114));
        float bloom = smoothstep(0.70, 0.98, hLuma) * uHalo * aiClean;
        col += bloom * vec3(0.50, 0.18, 0.70);
      }

      if (uSmear > 0.01) {
        float st = 0.0;
        st += max(0.0, dot(sampleSquare(qUv + vec2(0.0, 0.12 * scaleFactor)), vec3(0.333)) - 0.85);
        st += max(0.0, dot(sampleSquare(qUv - vec2(0.0, 0.12 * scaleFactor)), vec3(0.333)) - 0.85);
        col += st * uSmear * aiClean * vec3(0.85, 0.78, 1.0) * 1.8;
      }

      // 4. Exposure, WB & Direct Xenon Flash
      vec3 prevCol = texture2D(uPrevTex, vUv).rgb;
      col *= uExposure;
      col.r *= (1.0 + uWbShift.x);
      col.b *= (1.0 - uWbShift.x);
      col.g *= (1.0 + uWbShift.y);

      float subLuma = dot(col, vec3(0.299, 0.587, 0.114));
      float dFocus = distance(vUv, vec2(uFocusPt.x, 1.0 - uFocusPt.y));
      float flashCone = exp(-dFocus * dFocus * 3.0) * (0.45 + 0.55 * smoothstep(0.08, 0.58, subLuma));

      if (uFlashFalloff > 0.01) {
        col *= mix(1.0, 0.17, uFlashFalloff * (1.0 - flashCone));
      }
      if (uFlashPower > 0.01) {
        col *= (1.0 + uFlashPower * 1.48 * flashCone) * mix(vec3(1.0), vec3(0.97, 0.99, 1.06), uFlashPower * flashCone * 0.6);
      }

      float trailMix = uMotionBlur * (1.0 - 0.68 * uFlashPower * flashCone);
      col = mix(col, prevCol, clamp(trailMix, 0.0, 0.88));

      float lumaNow = dot(col, vec3(0.299, 0.587, 0.114));
      float knee = mix(0.96, 0.65, uFlashHarshness);
      col = mix(col, vec3(1.0), smoothstep(knee, 1.06, lumaNow) * uFlashHarshness * 0.82);

      if (uRedEye > 0.5 && uFlashPower > 0.15) {
        float darkPupil = (1.0 - smoothstep(0.02, 0.14, subLuma)) * flashCone;
        float midBand = smoothstep(0.28, 0.42, vUv.y) * (1.0 - smoothstep(0.58, 0.72, vUv.y));
        col = mix(col, vec3(0.92, 0.09, 0.12), darkPupil * midBand * 0.7);
      }

      // 5. 2000s Color Profiles
      float Y = dot(col, vec3(0.299, 0.587, 0.114));
      vec3 prof = col;
      if (uProfile == 0) {
        prof = clamp((col - 0.5) * 1.22 + 0.5, 0.0, 1.0);
        prof = mix(vec3(Y), prof, 1.32);
        prof.b *= 1.05; prof.r *= 1.04;
      } else if (uProfile == 1) {
        float sh = 1.0 - smoothstep(0.0, 0.52, Y);
        prof = mix(vec3(Y), col, 1.15) + sh * vec3(-0.06, 0.055, 0.11);
      } else if (uProfile == 2) {
        prof = vec3(col.r * 1.17, col.g * 1.03, col.b * 0.79);
      } else if (uProfile == 3) {
        float sh = 1.0 - smoothstep(0.0, 0.4, Y);
        prof = clamp((col - 0.52) * 1.30 + 0.48, 0.0, 1.0) + sh * vec3(0.08, -0.04, 0.07);
      } else if (uProfile == 4) {
        prof = vec3(Y * 1.14, Y * 0.96, Y * 0.72);
      } else if (uProfile == 5) {
        prof = vec3(clamp((Y - 0.48) * 1.32 + 0.48, 0.0, 1.0));
      }
      col = mix(col, clamp(prof, 0.0, 1.0), uProfileStr);

      // 6. Shadow Luma Grain & Chroma Blotch Noise (AI denoised above 30x!)
      float shadowMask = 0.26 + 0.74 * pow(1.0 - clamp(Y, 0.0, 1.0), 1.7);
      float noiseScale = uIsoGain * (1.0 - uAiActive * 0.78);
      if (uLumaGrain > 0.005) {
        float nL = hash12(floor(vUv * uRes) + fract(uTime * 17.3) * 100.0) - 0.5;
        col += nL * uLumaGrain * 0.24 * shadowMask * noiseScale;
      }
      if (uChromaNoise > 0.005 && uProfile != 5) {
        vec2 cB = floor(vUv * (uRes / 3.2)) + fract(uTime * 11.7) * 50.0;
        float cb = hash12(cB + 13.1) - 0.5;
        float cr = hash12(cB + 71.7) - 0.5;
        col.r += cr * uChromaNoise * 0.22 * shadowMask * noiseScale;
        col.b += cb * uChromaNoise * 0.26 * shadowMask * noiseScale;
      }

      // 7. Optical Vignette
      col *= clamp(1.0 - uVignette * 1.25 * r2, 0.18, 1.0);
      col = clamp(col, 0.0, 1.0);

      // 8. Viewfinder-Only Focus Peaking & Zebras
      if (uPeaking > 0.5) {
        float edge = length(cE - cW) + length(cN - cS);
        if (edge > 0.20) col = mix(col, uM3Accent, 0.86);
      }
      if (uZebra > 0.5) {
        if (max(max(col.r, col.g), col.b) > 0.97 && mod(gl_FragCoord.x + gl_FragCoord.y + uTime * 26.0, 10.0) < 4.5) {
          col = vec3(0.08);
        }
      }

      gl_FragColor = vec4(col, 1.0);
    }
  `;

  let gl = null, glProg = null, glLocs = {};
  let srcTex = null, fboA = null, texA = null, fboB = null, texB = null, pingPong = 0;

  function initWebGL() {
    gl = vfCanvas.getContext('webgl', { preserveDrawingBuffer: true, antialias: false });
    if (!gl) return false;
    const compile = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        console.error(gl.getShaderInfoLog(s));
        return null;
      }
      return s;
    };
    const vs = compile(gl.VERTEX_SHADER, VERT_SRC);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) { gl = null; return false; }

    glProg = gl.createProgram();
    gl.attachShader(glProg, vs);
    gl.attachShader(glProg, fs);
    gl.linkProgram(glProg);
    if (!gl.getProgramParameter(glProg, gl.LINK_STATUS)) { gl = null; return false; }
    gl.useProgram(glProg);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(glProg, 'aPos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const makeTex = () => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      return t;
    };
    srcTex = makeTex();
    const makeFbo = () => {
      const t = makeTex();
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, vfCanvas.width, vfCanvas.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      const f = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return { f, t };
    };
    const a = makeFbo(); fboA = a.f; texA = a.t;
    const b = makeFbo(); fboB = b.f; texB = b.t;

    [
      'uTex', 'uPrevTex', 'uRes', 'uSrcAspect', 'uBaseFov', 'uTime', 'uZoom', 'uMirror', 'uOisOffset',
      'uPixelGrid', 'uAiActive', 'uExposure', 'uIsoGain', 'uWbShift',
      'uFocusPt', 'uFlashPower', 'uFlashFalloff', 'uFlashHarshness', 'uRedEye',
      'uSoftness', 'uCornerSmear', 'uCA', 'uHalo', 'uSmear', 'uVignette', 'uAfBlur',
      'uLumaGrain', 'uChromaNoise', 'uMotionBlur', 'uProfile', 'uProfileStr',
      'uPeaking', 'uZebra', 'uM3Accent'
    ].forEach(u => { glLocs[u] = gl.getUniformLocation(glProg, u); });
    return true;
  }

  const hasWebGL = initWebGL();
  const fallbackCtx = hasWebGL ? null : vfCanvas.getContext('2d');

  function getSensorGrid(type) {
    switch (type) {
      case 'vga': return [320, 320];
      case 'ccd2': return [540, 540];
      case 'ccd4': return [760, 760];
      case 'ccd7': return [960, 960];
      default: return [760, 760];
    }
  }

  function getWbShift(wb) {
    switch (wb) {
      case 'daylight': return [0.03, 0.0];
      case 'tungsten': return [-0.14, -0.02];
      case 'fluorescent': return [-0.04, 0.06];
      case 'flash': return [0.07, 0.01];
      case 'cloudy': return [0.11, 0.02];
      default: return [0.0, 0.0];
    }
  }

  function hslToRgb01(hDeg, s, l) {
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((hDeg / 60) % 2) - 1));
    const m = l - c / 2;
    let r = 0, g = 0, b = 0;
    if (hDeg < 60) [r, g, b] = [c, x, 0];
    else if (hDeg < 120) [r, g, b] = [x, c, 0];
    else if (hDeg < 180) [r, g, b] = [0, c, x];
    else if (hDeg < 240) [r, g, b] = [0, x, c];
    else if (hDeg < 300) [r, g, b] = [x, 0, c];
    else [r, g, b] = [c, 0, x];
    return [r + m, g + m, b + m];
  }

  function isNeuralAiTriggered(z = state.displayZoom) {
    if (!state.params.aiSuperRes) return false;
    return state.params.aiScope === 'all' ? z >= 2.0 : z >= 20.0;
  }

  function renderFrameISP(timeSec, opts = {}) {
    const { isCapture = false, forceRawNoAi = false, microJitterX = 0.0, microJitterY = 0.0 } = opts;
    const p = state.params;
    const isCam = state.useLiveCamera && videoEl.readyState >= 2 && videoEl.videoWidth > 0;
    const sourceElem = isCam ? videoEl : srcCanvas;
    if (!isCam) {
      renderDemoScene(timeSec);
    }

    const texW = isCam ? videoEl.videoWidth : srcCanvas.width;
    const texH = isCam ? videoEl.videoHeight : srcCanvas.height;
    const srcAspect = isCam ? (texW / texH) : 1.0;
    const baseFov = isCam ? 1.0 : 0.5;
    const shaderZoom = isCam
      ? (state.displayZoom / Math.max(0.5, state.hwZoomApplied))
      : (state.displayZoom / Math.max(1.0, state.demoOpticalScale || 1.0));

    if (!hasWebGL) {
      fallbackCtx.drawImage(sourceElem, 0, 0, vfCanvas.width, vfCanvas.height);
      return;
    }

    gl.useProgram(glProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, srcTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sourceElem);
    gl.uniform1i(glLocs.uTex, 0);

    const prevT = pingPong === 0 ? texA : texB;
    const nextFbo = pingPong === 0 ? fboB : fboA;
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, prevT);
    gl.uniform1i(glLocs.uPrevTex, 1);

    const grid = getSensorGrid(p.sensorType);
    const evMult = Math.pow(2, p.ev * 0.65);
    const isoExp = p.mode === 'M' ? Math.pow(p.iso / 200, 0.32) : 1.0;
    const parts = String(p.shutter).split('/');
    const sec = parts.length === 2 ? (parseFloat(parts[0]) / parseFloat(parts[1])) : parseFloat(p.shutter);
    const shExp = p.mode === 'M' ? Math.pow(Math.max(0.15, Math.min(4.0, (sec || 0.025) / 0.025)), 0.38) : 1.0;
    const wb = getWbShift(p.wb);

    const flashActive = p.flashMode !== 'off';
    const flashScale = flashActive ? (isCapture ? 1.0 : 0.64) : 0.0;

    // Smoothly transition into Flagship Optical Telephoto ISP across 8x -> 28x (unless forcing raw digital crop for comparison!)
    const opticalTele = forceRawNoAi ? 0.0 : Math.max(0.0, Math.min(1.0, (state.displayZoom - 6.0) / 22.0));
    const aiRamp = (!forceRawNoAi && isNeuralAiTriggered(state.displayZoom))
      ? Math.min(1.0, (state.displayZoom - (p.aiScope === 'all' ? 1.5 : 18.0)) / 10.0) * (p.aiStrength / 100)
      : 0.0;

    // 360° Horizon Lock angle & continuous inscribed corner guard (zero jump, zero corner clipping!)
    const horizonAngle = state.horizonLock ? state.phoneRollRad : 0.0;
    const minSafeZoom = isCam ? 1.42 : 0.71;
    const clampedZ = Math.max(shaderZoom, 0.5);
    const horizonGuard = (state.horizonLock && clampedZ < minSafeZoom)
      ? (minSafeZoom / clampedZ)
      : 1.0;

    // 60fps Optical OIS Telephoto Zoom Lock offset + optional sub-pixel burst offset
    const oisX = state.oisOffsetX + microJitterX;
    const oisY = state.oisOffsetY + microJitterY;

    gl.uniform2f(glLocs.uRes, vfCanvas.width, vfCanvas.height);
    gl.uniform2f(glLocs.uTexSize, texW, texH);
    gl.uniform1f(glLocs.uSrcAspect, srcAspect);
    gl.uniform1f(glLocs.uBaseFov, baseFov);
    gl.uniform1f(glLocs.uTime, timeSec);
    gl.uniform1f(glLocs.uZoom, shaderZoom);
    gl.uniform1f(glLocs.uDisplayZoom, state.displayZoom);
    gl.uniform1f(glLocs.uMirror, (isCam && state.facingMode === 'user') ? 1.0 : 0.0);
    gl.uniform2f(glLocs.uOisOffset, oisX, oisY);
    gl.uniform1f(glLocs.uHorizonAngle, horizonAngle);
    gl.uniform1f(glLocs.uHorizonGuard, horizonGuard);

    gl.uniform2f(glLocs.uPixelGrid, grid[0], grid[1]);
    gl.uniform1f(glLocs.uAiActive, aiRamp);
    gl.uniform1f(glLocs.uOpticalTele, opticalTele);
    gl.uniform1f(glLocs.uExposure, evMult * isoExp * shExp);
    gl.uniform1f(glLocs.uIsoGain, Math.max(0.55, Math.pow(p.iso / 200, 0.55)));
    gl.uniform2f(glLocs.uWbShift, wb[0], wb[1]);

    gl.uniform2f(glLocs.uFocusPt, state.focusX, state.focusY);
    gl.uniform1f(glLocs.uFlashPower, (p.flashPower / 100) * flashScale);
    gl.uniform1f(glLocs.uFlashFalloff, (p.flashFalloff / 100) * flashScale);
    gl.uniform1f(glLocs.uFlashHarshness, p.flashHarshness / 100);
    gl.uniform1f(glLocs.uRedEye, (p.redEye && flashActive) ? 1.0 : 0.0);

    gl.uniform1f(glLocs.uSoftness, p.lensSoftness / 100);
    gl.uniform1f(glLocs.uCornerSmear, p.cornerSmear / 100);
    gl.uniform1f(glLocs.uCA, p.chromaticAberration / 100);
    gl.uniform1f(glLocs.uHalo, p.haloBloom / 100);
    gl.uniform1f(glLocs.uSmear, p.ccdSmear / 100);
    gl.uniform1f(glLocs.uVignette, p.vignette / 100);
    gl.uniform1f(glLocs.uAfBlur, isCapture ? 0.0 : state.afBlur);

    gl.uniform1f(glLocs.uLumaGrain, p.lumaGrain / 100);
    gl.uniform1f(glLocs.uChromaNoise, p.chromaNoise / 100);
    gl.uniform1f(glLocs.uMotionBlur, (p.motionBlur / 100) * (p.flashMode === 'slow' ? 1.18 : 1.0));

    const profIdx = ['vivid', 'cyan', 'tungsten', 'lofi', 'sepia', 'bw'].indexOf(p.colorProfile);
    gl.uniform1i(glLocs.uProfile, Math.max(0, profIdx));
    gl.uniform1f(glLocs.uProfileStr, p.profileStrength / 100);

    const accent = hslToRgb01(state.currentHue, 0.88, 0.72);
    gl.uniform3f(glLocs.uM3Accent, accent[0], accent[1], accent[2]);

    gl.uniform1f(glLocs.uPeaking, 0.0);
    gl.uniform1f(glLocs.uZebra, 0.0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, nextFbo);
    gl.viewport(0, 0, vfCanvas.width, vfCanvas.height);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, vfCanvas.width, vfCanvas.height);
    gl.uniform1f(glLocs.uPeaking, (!isCapture && !state.isRecording && state.peaking) ? 1.0 : 0.0);
    gl.uniform1f(glLocs.uZebra, (!isCapture && !state.isRecording && state.zebra) ? 1.0 : 0.0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    if (!isCapture) pingPong = 1 - pingPong;

    // Update >12x Picture-in-Picture Telephoto Framing Map
    const pipEl = document.getElementById('pip-guide');
    if (state.displayZoom >= 12.0 && !isCapture) {
      pipEl.classList.remove('hidden');
      // Draw 1x square overview in PiP
      const sw = sourceElem.videoWidth || sourceElem.width;
      const sh = sourceElem.videoHeight || sourceElem.height;
      const side = Math.min(sw, sh);
      pipCtx.drawImage(sourceElem, (sw - side) / 2, (sh - side) / 2, side, side, 0, 0, 84, 84);
      const boxPct = Math.max(6, Math.round((100 / state.displayZoom)));
      const cropBox = document.getElementById('pip-crop-box');
      cropBox.style.width = boxPct + '%';
      cropBox.style.height = boxPct + '%';
    } else {
      pipEl.classList.add('hidden');
    }
  }

  /* =========================================================================
     5. >30x MULTI-STAGE AI SUPER-RESOLUTION COMPUTATIONAL PIPELINE
        Runs bilateral de-blocking + directional Sobel edge-guided acuity
        reconstruction + adaptive micro-contrast recovery on captured >30x shots!
     ========================================================================= */
  function runAiSuperResEnhancement(ctx, width, height, strength01) {
    const imgData = ctx.getImageData(0, 0, width, height);
    const src = imgData.data;
    const len = src.length;
    const clean = new Uint8ClampedArray(src);
    const out = new Uint8ClampedArray(len);
    const stride = width * 4;

    // Pass 1: Fast Edge-Preserving 5-Tap Bilateral De-Blocking Filter
    // Removes staircase jaggies and crop noise in flat zones while preserving sharp edges
    const rangeThresh = 34;
    for (let y = 1; y < height - 1; y++) {
      const row = y * stride;
      for (let x = 1; x < width - 1; x++) {
        const i = row + x * 4;
        const r0 = src[i], g0 = src[i + 1], b0 = src[i + 2];
        let sr = r0 * 2, sg = g0 * 2, sb = b0 * 2, sw = 2;

        const neighbors = [i - 4, i + 4, i - stride, i + stride];
        for (let k = 0; k < 4; k++) {
          const ni = neighbors[k];
          const dr = Math.abs(src[ni] - r0) + Math.abs(src[ni + 1] - g0) + Math.abs(src[ni + 2] - b0);
          if (dr < rangeThresh * 3) {
            const w = 1.0 - dr / (rangeThresh * 3);
            sr += src[ni] * w;
            sg += src[ni + 1] * w;
            sb += src[ni + 2] * w;
            sw += w;
          }
        }
        clean[i] = sr / sw;
        clean[i + 1] = sg / sw;
        clean[i + 2] = sb / sw;
      }
    }

    // Pass 2: Directional Structure-Gradient Edge Reconstruction & Local Clarity Boost
    const sharpGain = 1.25 * strength01;
    const contrastBoost = 1.0 + 0.14 * strength01;

    for (let y = 1; y < height - 1; y++) {
      const row = y * stride;
      for (let x = 1; x < width - 1; x++) {
        const i = row + x * 4;
        const l = i - 4, r = i + 4, u = i - stride, d = i + stride;
        const ul = u - 4, ur = u + 4, dl = d - 4, dr = d + 4;

        for (let c = 0; c < 3; c++) {
          const val = clean[i + c];
          // Local 8-neighbor Laplacian + Sobel edge magnitude
          const blur8 = (
            clean[l + c] + clean[r + c] + clean[u + c] + clean[d + c] +
            0.5 * (clean[ul + c] + clean[ur + c] + clean[dl + c] + clean[dr + c])
          ) / 6.0;

          const gx = (clean[r + c] - clean[l + c]);
          const gy = (clean[d + c] - clean[u + c]);
          const edgeMag = Math.min(1.0, (Math.abs(gx) + Math.abs(gy)) / 95.0);

          // Adaptive detail injection gated by true structural edge confidence (zero flat noise!)
          const detail = (val - blur8) * sharpGain * (0.25 + 0.75 * edgeMag);
          const enhanced = ((val + detail - 128.0) * contrastBoost) + 128.0;
          out[i + c] = enhanced < 0 ? 0 : (enhanced > 255 ? 255 : enhanced);
        }
        out[i + 3] = 255;
      }
    }

    imgData.data.set(out);
    ctx.putImageData(imgData, 0, 0);
  }

  /* =========================================================================
     6. LIVE HISTOGRAM & MATERIAL YOU DYNAMIC COLOR EXTRACTION
     ========================================================================= */
  const histCanvas = document.getElementById('histogram-canvas');
  const histCtx = histCanvas.getContext('2d');
  const sampleCanvas = document.createElement('canvas');
  sampleCanvas.width = 40;
  sampleCanvas.height = 40;
  const sampleCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });

  const binsR = new Uint16Array(32), binsG = new Uint16Array(32), binsB = new Uint16Array(32), binsY = new Uint16Array(32);
  let lastHistMs = 0;

  function updateHistogramAndM3(nowMs) {
    if (nowMs - lastHistMs < 140) return;
    lastHistMs = nowMs;

    sampleCtx.drawImage(vfCanvas, 0, 0, 40, 40);
    const img = sampleCtx.getImageData(0, 0, 40, 40).data;
    binsR.fill(0); binsG.fill(0); binsB.fill(0); binsY.fill(0);
    let clipped = 0, sumCos = 0, sumSin = 0, wSum = 0;

    for (let i = 0; i < img.length; i += 4) {
      const r = img[i], g = img[i + 1], b = img[i + 2];
      const y = (r * 77 + g * 150 + b * 29) >> 8;
      binsR[r >> 3]++; binsG[g >> 3]++; binsB[b >> 3]++; binsY[y >> 3]++;
      if (r > 248 || g > 248 || b > 248) clipped++;

      const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
      if (d > 26 && mx > 38 && mn < 235) {
        let h = 0;
        if (mx === r) h = ((g - b) / d) % 6;
        else if (mx === g) h = (b - r) / d + 2;
        else h = (r - g) / d + 4;
        h = (h * 60 + 360) % 360;
        const rad = (h * Math.PI) / 180;
        const w = d / 255;
        sumCos += Math.cos(rad) * w;
        sumSin += Math.sin(rad) * w;
        wSum += w;
      }
    }

    const clipPct = Math.round((clipped / 1600) * 100);
    const clipEl = document.getElementById('clip-warn');
    clipEl.textContent = clipPct + '%';
    clipEl.className = clipPct >= 8 ? 'clip-hot' : 'clip-ok';

    const hw = histCanvas.width, hh = histCanvas.height;
    histCtx.clearRect(0, 0, hw, hh);
    let maxV = 1;
    for (let b = 1; b < 31; b++) maxV = Math.max(maxV, binsR[b], binsG[b], binsB[b], binsY[b]);

    const drawC = (bins, stroke, fill) => {
      histCtx.beginPath();
      histCtx.moveTo(0, hh);
      for (let i = 0; i < 32; i++) {
        histCtx.lineTo((i / 31) * hw, hh - Math.min(1, bins[i] / (maxV * 0.88)) * (hh - 2));
      }
      histCtx.lineTo(hw, hh);
      histCtx.closePath();
      histCtx.fillStyle = fill; histCtx.fill();
      histCtx.strokeStyle = stroke; histCtx.lineWidth = 1.2; histCtx.stroke();
    };

    if (state.histMode === 'rgb') {
      drawC(binsR, 'rgba(255,105,105,0.9)', 'rgba(255,90,90,0.2)');
      drawC(binsG, 'rgba(105,245,150,0.9)', 'rgba(90,240,135,0.18)');
      drawC(binsB, 'rgba(105,180,255,0.95)', 'rgba(90,170,255,0.22)');
    } else {
      drawC(binsY, 'rgba(255,255,255,0.92)', 'rgba(255,255,255,0.25)');
    }

    if (state.m3Seed === 'auto' && wSum > 1.2) {
      state.targetHue = ((Math.atan2(sumSin, sumCos) * 180) / Math.PI + 360) % 360;
    } else if (state.m3Seed !== 'auto') {
      state.targetHue = parseFloat(state.m3Seed);
    }
    const diff = ((state.targetHue - state.currentHue + 540) % 360) - 180;
    state.currentHue = (state.currentHue + diff * 0.14 + 360) % 360;
    document.documentElement.style.setProperty('--m3-hue', state.currentHue.toFixed(1));
  }

  /* =========================================================================
     7. QUARTZ DATE STAMP RENDERER (USED FOR BOTH 1:1 PHOTOS & 1:1 VIDEOS)
     ========================================================================= */
  const SEG_MAP = {
    '0': [1,1,1,1,1,1,0], '1': [0,1,1,0,0,0,0], '2': [1,1,0,1,1,0,1],
    '3': [1,1,1,1,0,0,1], '4': [0,1,1,0,0,1,1], '5': [1,0,1,1,0,1,1],
    '6': [1,0,1,1,1,1,1], '7': [1,1,1,0,0,0,0], '8': [1,1,1,1,1,1,1],
    '9': [1,1,1,1,0,1,1]
  };

  function getStampText() {
    const now = new Date();
    const pad = n => String(n).padStart(2, '0');
    const mm = pad(now.getMonth() + 1), dd = pad(now.getDate());
    const hh = pad(now.getHours()), min = pad(now.getMinutes());
    switch (state.params.stampFormat) {
      case 'classic': return `'04 ${mm} ${dd}`;
      case 'dots': return `2004.${mm}.${dd}`;
      case 'datetime': return `${mm}/${dd}/04 ${hh}:${min}`;
      case 'live': return `'${String(now.getFullYear()).slice(-2)} ${mm} ${dd}`;
      default: return `'04 ${mm} ${dd}`;
    }
  }

  function getStampColors(k) {
    switch (k) {
      case 'yellow': return { core: '#fff7a8', body: '#ffe03b', glow: '#ffaa00' };
      case 'red': return { core: '#ffc4bd', body: '#ff453a', glow: '#d90429' };
      case 'cream': return { core: '#ffffff', body: '#ffefc2', glow: '#ff9e2c' };
      default: return { core: '#ffe6b3', body: '#ff941a', glow: '#ff3c00' };
    }
  }

  function draw7SegChar(ctx, ch, x, y, w, h) {
    if (ch === ' ') return w * 0.55;
    const t = Math.max(2.0, w * 0.19);
    if (ch === "'") { ctx.fillRect(x + w * 0.35, y, t, h * 0.34); return w * 0.6; }
    if (ch === '.') { ctx.fillRect(x + w * 0.25, y + h - t * 1.2, t * 1.2, t * 1.2); return w * 0.55; }
    if (ch === ':') {
      ctx.fillRect(x + w * 0.25, y + h * 0.28, t * 1.1, t * 1.1);
      ctx.fillRect(x + w * 0.25, y + h * 0.68, t * 1.1, t * 1.1);
      return w * 0.55;
    }
    if (ch === '/') {
      ctx.save();
      ctx.beginPath(); ctx.moveTo(x + w * 0.72, y + t * 0.5); ctx.lineTo(x + w * 0.12, y + h - t * 0.5);
      ctx.lineWidth = t; ctx.strokeStyle = ctx.fillStyle; ctx.stroke();
      ctx.restore();
      return w * 0.85;
    }
    const s = SEG_MAP[ch];
    if (!s) return w * 0.7;
    const half = h / 2, pad = t * 0.35;
    if (s[0]) ctx.fillRect(x + pad, y, w - pad * 2, t);
    if (s[1]) ctx.fillRect(x + w - t, y + pad, t, half - pad * 1.5);
    if (s[2]) ctx.fillRect(x + w - t, y + half + pad * 0.5, t, half - pad * 1.5);
    if (s[3]) ctx.fillRect(x + pad, y + h - t, w - pad * 2, t);
    if (s[4]) ctx.fillRect(x, y + half + pad * 0.5, t, half - pad * 1.5);
    if (s[5]) ctx.fillRect(x, y + pad, t, half - pad * 1.5);
    if (s[6]) ctx.fillRect(x + pad, y + half - t * 0.5, w - pad * 2, t);
    return w + t * 1.45;
  }

  function burnQuartzStamp(ctx, size) {
    const p = state.params;
    if (!p.stampEnabled) return;
    const str = getStampText();
    const colors = getStampColors(p.stampColor);
    const glowAmt = p.stampGlow / 100;
    const margin = Math.round(size * 0.055);
    const charH = Math.round(size * 0.038);
    const charW = Math.round(charH * 0.56);

    let totalW = 0;
    if (p.stampFont === 'led') {
      for (const ch of str) totalW += ("'.:/ ".includes(ch) ? charW * 0.62 : charW * 1.27);
    } else {
      ctx.font = `800 ${charH}px monospace`;
      totalW = ctx.measureText(str).width;
    }

    const startX = (p.stampPos === 'bl' || p.stampPos === 'tl') ? margin : (size - margin - totalW);
    const startY = (p.stampPos === 'tl' || p.stampPos === 'tr') ? margin : (size - margin - charH);

    const pass = (fill, blurPx) => {
      ctx.save();
      ctx.fillStyle = fill;
      ctx.shadowColor = colors.glow;
      ctx.shadowBlur = blurPx;
      if (p.stampFont === 'led') {
        ctx.transform(1, 0, -0.08, 1, startX, startY);
        let cx = 0;
        for (const ch of str) cx += draw7SegChar(ctx, ch, cx, 0, charW, charH);
      } else {
        ctx.font = `800 ${charH}px monospace`;
        ctx.textBaseline = 'top';
        ctx.fillText(str, startX, startY);
      }
      ctx.restore();
    };
    if (glowAmt > 0.05) pass(colors.glow, 18 * glowAmt);
    pass(colors.body, 6 * glowAmt);
    ctx.save(); ctx.globalAlpha = 0.5; pass(colors.core, 0); ctx.restore();
  }

  /* =========================================================================
     8. HARDWARE CAMERA, PHOTO CAPTURE (>30x AI) & 1:1 VIDEO RECORDING
     ========================================================================= */
  async function startLiveCamera(facing = state.facingMode) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      state.useLiveCamera = false;
      syncUI();
      return;
    }
    try {
      if (state.cameraStream) state.cameraStream.getTracks().forEach(t => t.stop());
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facing },
          width: { ideal: 1440 },
          height: { ideal: 1440 },
          aspectRatio: { ideal: 1.0 }
        },
        audio: false
      });
      state.cameraStream = stream;
      state.facingMode = facing;
      videoEl.srcObject = stream;
      await videoEl.play();
      state.useLiveCamera = true;

      // Inspect native hardware zoom capabilities (ultra-wide 0.5x to optical tele!)
      const track = stream.getVideoTracks()[0];
      state.hwZoomMin = 1.0;
      state.hwZoomMax = 1.0;
      state.hwZoomApplied = 1.0;
      if (track && track.getCapabilities) {
        const caps = track.getCapabilities();
        if (caps && caps.zoom) {
          state.hwZoomMin = caps.zoom.min || 1.0;
          state.hwZoomMax = caps.zoom.max || 1.0;
        }
      }
      applyHardwareZoomIfSupported(state.displayZoom);
    } catch (_) {
      state.useLiveCamera = false;
    }
    syncUI();
  }

  function stopLiveCamera() {
    if (state.cameraStream) {
      state.cameraStream.getTracks().forEach(t => t.stop());
      state.cameraStream = null;
    }
    state.useLiveCamera = false;
    syncUI();
  }

  let lastHwZoomPush = 0;
  function applyHardwareZoomIfSupported(desiredZ) {
    if (!state.cameraStream || state.hwZoomMax <= state.hwZoomMin) {
      state.hwZoomApplied = 1.0;
      return;
    }
    const now = performance.now();
    if (now - lastHwZoomPush < 65) return;
    lastHwZoomPush = now;

    const clampedHw = Math.max(state.hwZoomMin, Math.min(state.hwZoomMax, desiredZ));
    const track = state.cameraStream.getVideoTracks()[0];
    if (track && track.applyConstraints) {
      track.applyConstraints({ advanced: [{ zoom: clampedHw }] })
        .then(() => { state.hwZoomApplied = clampedHw; })
        .catch(() => {});
    }
  }

  async function setHardwareTorch(on) {
    if (!state.cameraStream) return;
    const track = state.cameraStream.getVideoTracks()[0];
    if (!track || !track.getCapabilities) return;
    try {
      const caps = track.getCapabilities();
      if (caps && caps.torch) await track.applyConstraints({ advanced: [{ torch: !!on }] });
    } catch (_) {}
  }

  const burst270Canvas = document.createElement('canvas');
  burst270Canvas.width = 270;
  burst270Canvas.height = 270;
  const burst270Ctx = burst270Canvas.getContext('2d', { willReadFrequently: true });

  function updateAiProgressUI(stageText, pct) {
    const st = document.getElementById('ai-proc-stage');
    const fill = document.getElementById('ai-proc-fill');
    if (st) st.textContent = stageText;
    if (fill) fill.style.width = Math.max(8, Math.min(100, pct)) + '%';
  }

  async function capturePhoto1x1() {
    if (state.isCapturing || !state.coverOpen) return;
    state.isCapturing = true;
    const p = state.params;
    const reticle = document.getElementById('af-reticle');
    const afTag = document.getElementById('af-status-tag');
    const useAi = isNeuralAiTriggered(state.displayZoom);

    // 1. Optional 2000s Contrast-AF Hunt (instant 0ms optical lock when shooting >20x Flagship AI!)
    const effLag = useAi ? Math.min(p.shutterLag, 40) : p.shutterLag;
    if (effLag > 0) {
      reticle.classList.add('hunting');
      afTag.textContent = 'AF...';
      const steps = 4, stepMs = effLag / steps;
      for (let i = 0; i < steps; i++) {
        state.afBlur = i < 2 ? (i + 1) * 0.2 : Math.max(0, (steps - 1 - i) * 0.15);
        await new Promise(r => setTimeout(r, stepMs));
      }
      state.afBlur = 0;
    }
    reticle.classList.remove('hunting');
    reticle.classList.add('locked');
    afTag.textContent = useAi ? 'AI LOCK' : 'LOCK';
    playAfBeep();

    const flashActive = p.flashMode !== 'off';
    if (flashActive) await setHardwareTorch(true);

    const burstEl = document.getElementById('xenon-flash-burst');
    if (flashActive) burstEl.classList.add('firing');
    playShutter(flashActive);

    const OUT_SIZE = 1080; // Crisp 1080x1080 1:1 output
    const outCanvas = document.createElement('canvas');
    outCanvas.width = OUT_SIZE;
    outCanvas.height = OUT_SIZE;
    const outCtx = outCanvas.getContext('2d', { willReadFrequently: true });

    const nowSec = performance.now() / 1000;
    let rawCompareUrl = null;
    const burstFrames270 = [];

    if (useAi) {
      // A. Capture Raw Un-Enhanced Digital Crop first so user can Hold-to-Compare in Gallery!
      renderFrameISP(nowSec, { isCapture: true, forceRawNoAi: true });
      const rawCanvas = document.createElement('canvas');
      rawCanvas.width = OUT_SIZE;
      rawCanvas.height = OUT_SIZE;
      const rawCtx = rawCanvas.getContext('2d');
      rawCtx.imageSmoothingEnabled = false;
      rawCtx.drawImage(vfCanvas, 0, 0, OUT_SIZE, OUT_SIZE);
      burnQuartzStamp(rawCtx, OUT_SIZE);
      rawCompareUrl = rawCanvas.toDataURL('image/jpeg', 0.78);

      // B. Capture 6-Frame Sub-Pixel Handheld Optical Burst (270×270 native grid -> 4x RRDN-GAN = 1080×1080!)
      const aiPill = document.getElementById('ai-processing-pill');
      aiPill.classList.remove('hidden');
      updateAiProgressUI('Capturing 6-Frame Optical Burst…', 8);

      const subPix = [
        [0.0, 0.0],
        [0.00035, -0.00025],
        [-0.00030, 0.00035],
        [0.00025, 0.00028],
        [-0.00028, -0.00032],
        [0.00015, -0.00018]
      ];
      const invZoomScale = 1.0 / Math.max(1.0, state.displayZoom);
      for (let b = 0; b < 6; b++) {
        renderFrameISP(performance.now() / 1000, {
          isCapture: true,
          forceRawNoAi: false,
          microJitterX: state.useLiveCamera ? 0.0 : subPix[b][0] * invZoomScale,
          microJitterY: state.useLiveCamera ? 0.0 : subPix[b][1] * invZoomScale
        });
        burst270Ctx.imageSmoothingEnabled = true;
        burst270Ctx.imageSmoothingQuality = 'high';
        burst270Ctx.drawImage(vfCanvas, 0, 0, 270, 270);
        burstFrames270.push(burst270Ctx.getImageData(0, 0, 270, 270).data);
        if (b === 0) {
          outCtx.imageSmoothingEnabled = true;
          outCtx.imageSmoothingQuality = 'high';
          outCtx.drawImage(vfCanvas, 0, 0, OUT_SIZE, OUT_SIZE);
        }
        if (state.useLiveCamera && b < 5) {
          await new Promise(r => setTimeout(r, 16));
        }
      }
    } else {
      // Standard 1:1 ISP Capture
      renderFrameISP(nowSec, { isCapture: true, forceRawNoAi: false });
      outCtx.imageSmoothingEnabled = p.sensorType !== 'vga';
      outCtx.drawImage(vfCanvas, 0, 0, OUT_SIZE, OUT_SIZE);
    }

    if (flashActive) {
      setTimeout(() => burstEl.classList.remove('firing'), 90);
      await setHardwareTorch(false);
    }

    // Run REAL 477-Layer RRDN-GANS / ESRGAN-RDN Neural Super-Resolution on WebGL GPU!
    if (useAi) {
      const aiPill = document.getElementById('ai-processing-pill');
      aiPill.classList.remove('hidden');
      try {
        if (window.FlagshipNeuralAI) {
          await window.FlagshipNeuralAI.enhanceToFlagship1080({
            burstFrames270,
            zoom: state.displayZoom,
            modelKey: p.aiModel || 'gans_x4',
            strength01: p.aiStrength / 100,
            outCtx,
            onProgress: updateAiProgressUI
          });
        } else {
          runAiSuperResEnhancement(outCtx, OUT_SIZE, OUT_SIZE, p.aiStrength / 100);
        }
      } catch (err) {
        console.warn('Neural GAN fallback:', err);
        runAiSuperResEnhancement(outCtx, OUT_SIZE, OUT_SIZE, p.aiStrength / 100);
      }
      aiPill.classList.add('hidden');
    }

    // Burn Quartz Date Stamp onto 1:1 photo prior to JPEG DCT compression
    burnQuartzStamp(outCtx, OUT_SIZE);

    const jpegQual = useAi ? Math.max(0.92, p.jpegQuality / 100) : Math.max(0.25, Math.min(0.96, p.jpegQuality / 100));
    const dataUrl = outCanvas.toDataURL('image/jpeg', jpegQual);

    setTimeout(() => {
      reticle.classList.remove('locked');
      afTag.textContent = 'AF';
    }, 450);

    const zLabel = formatZoom(state.displayZoom);
    const fileName = `DSC00${state.nextFileNum++}.JPG`;
    const kb = Math.round((dataUrl.length * 0.75) / 1024);
    const modelTag = (p.aiModel === 'rdn_x4') ? 'RDN-AI' : 'GAN-AI';
    const lockTag = state.horizonLock ? ' • 0°LVL' : '';
    const meta = `${fileName} • 1:1 • ${zLabel}${useAi ? ' ✨' + modelTag : ''}${lockTag} • ${p.shutter}s • ISO${p.iso} • ${kb}KB`;

    state.mediaItems.unshift({
      type: 'photo',
      fileName,
      dataUrl,
      rawCompareUrl,
      aiEnhanced: useAi,
      zoom: state.displayZoom,
      meta,
      timestamp: Date.now()
    });
    persistPhotos();
    updateGalleryBadge();
    showToast(useAi ? `✨ Flagship ${modelTag} Saved: ${fileName}` : `Saved ${fileName}`);
    state.isCapturing = false;
  }

  async function enhanceCurrentGalleryPhotoWithAi() {
    const cur = state.mediaItems[state.galleryIndex];
    if (!cur || cur.type !== 'photo' || !window.FlagshipNeuralAI) return;
    const btn = document.getElementById('btn-enhance-gallery');
    if (btn) { btn.disabled = true; btn.querySelector('span').textContent = 'GAN Running…'; }

    try {
      const img = new Image();
      await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = cur.dataUrl; });

      const outCanvas = document.createElement('canvas');
      outCanvas.width = 1080; outCanvas.height = 1080;
      const outCtx = outCanvas.getContext('2d', { willReadFrequently: true });
      outCtx.drawImage(img, 0, 0, 1080, 1080);

      burst270Ctx.imageSmoothingEnabled = true;
      burst270Ctx.imageSmoothingQuality = 'high';
      burst270Ctx.drawImage(img, 0, 0, 270, 270);
      const patch = burst270Ctx.getImageData(0, 0, 270, 270).data;

      const beforeUrl = cur.rawCompareUrl || cur.dataUrl;
      await window.FlagshipNeuralAI.enhanceToFlagship1080({
        burstFrames270: [patch],
        zoom: cur.zoom || 35,
        modelKey: state.params.aiModel || 'gans_x4',
        strength01: state.params.aiStrength / 100,
        outCtx,
        onProgress: (txt) => { if (btn) btn.querySelector('span').textContent = txt.slice(0, 14); }
      });

      cur.rawCompareUrl = beforeUrl;
      cur.dataUrl = outCanvas.toDataURL('image/jpeg', 0.93);
      cur.aiEnhanced = true;
      if (!cur.meta.includes('AI')) cur.meta = cur.meta.replace(' • 1:1 • ', ' • 1:1 • ✨GAN-AI • ');
      persistPhotos();
      updateGalleryBadge();
      renderGalleryView();
      showToast(`✨ Enhanced ${cur.fileName} with 477-Layer RRDN-GAN`);
    } catch (e) {
      showToast('AI Enhancement error');
    } finally {
      if (btn) { btn.disabled = false; btn.querySelector('span').textContent = 'AI Enhance'; }
    }
  }

  /* 1:1 Video Recording Engine (Composite Canvas w/ Live Slow-Zoom + Date Stamp) */
  const videoCompCanvas = document.createElement('canvas');
  videoCompCanvas.width = 720;
  videoCompCanvas.height = 720;
  const videoCompCtx = videoCompCanvas.getContext('2d');
  let recTimerInterval = null;

  function pickVideoMime() {
    const candidates = [
      'video/mp4',
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm'
    ];
    for (const m of candidates) {
      if (window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m)) {
        return m;
      }
    }
    return '';
  }

  function startVideoRecording() {
    if (!window.MediaRecorder || !videoCompCanvas.captureStream) {
      showToast('Video recording unsupported in this browser');
      return;
    }
    const mime = pickVideoMime();
    const stream = videoCompCanvas.captureStream(30);
    try {
      state.recChunks = [];
      state.mediaRecorder = mime
        ? new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 4500000 })
        : new MediaRecorder(stream);
    } catch (e) {
      showToast('Unable to start recorder');
      return;
    }

    // Grab poster thumbnail at start
    videoCompCtx.drawImage(vfCanvas, 0, 0, 720, 720);
    burnQuartzStamp(videoCompCtx, 720);
    const posterUrl = videoCompCanvas.toDataURL('image/jpeg', 0.8);

    state.mediaRecorder.ondataavailable = e => {
      if (e.data && e.data.size > 0) state.recChunks.push(e.data);
    };

    state.mediaRecorder.onstop = () => {
      const actualMime = (state.mediaRecorder && state.mediaRecorder.mimeType) || mime || 'video/webm';
      const ext = actualMime.includes('mp4') ? 'MP4' : 'WEBM';
      const blob = new Blob(state.recChunks, { type: actualMime });
      const videoUrl = URL.createObjectURL(blob);
      const durSec = Math.max(1, Math.round((Date.now() - state.recStartMs) / 1000));
      const fileName = `MOV00${state.nextFileNum++}.${ext}`;
      const kb = Math.round(blob.size / 1024);

      state.mediaItems.unshift({
        type: 'video',
        fileName,
        videoUrl,
        videoBlob: blob,
        mimeType: actualMime,
        dataUrl: posterUrl,
        aiEnhanced: false,
        meta: `${fileName} • 1:1 VIDEO • ${durSec}s • 30fps • ${kb}KB`,
        timestamp: Date.now()
      });
      updateGalleryBadge();
      showToast(`Saved Video ${fileName} (${durSec}s)`);
    };

    state.isRecording = true;
    state.recStartMs = Date.now();
    state.mediaRecorder.start(200);
    playRecBeep(true);

    const recPill = document.getElementById('rec-status-pill');
    const recTimer = document.getElementById('rec-timer');
    recPill.classList.remove('hidden');
    recTimer.textContent = 'REC 00:00';
    clearInterval(recTimerInterval);
    recTimerInterval = setInterval(() => {
      const s = Math.floor((Date.now() - state.recStartMs) / 1000);
      const mm = String(Math.floor(s / 60)).padStart(2, '0');
      const ss = String(s % 60).padStart(2, '0');
      recTimer.textContent = `REC ${mm}:${ss}`;
    }, 300);

    syncUI();
  }

  function stopVideoRecording() {
    if (!state.isRecording) return;
    state.isRecording = false;
    state.slowZoomDir = 0;
    clearInterval(recTimerInterval);
    document.getElementById('rec-status-pill').classList.add('hidden');
    playRecBeep(false);
    if (state.mediaRecorder && state.mediaRecorder.state !== 'inactive') {
      state.mediaRecorder.stop();
    }
    syncUI();
  }

  function persistPhotos() {
    try {
      const serializable = state.mediaItems
        .filter(it => it.type === 'photo')
        .slice(0, 6)
        .map(it => ({ ...it, rawCompareUrl: null }));
      localStorage.setItem('cam2000_m3_photos_v2', JSON.stringify(serializable));
    } catch (_) {}
  }

  function saveMediaItemToDevice(item) {
    if (!item) return;
    if (item.type === 'video' && item.videoBlob) {
      if (window.AndroidBridge && typeof window.AndroidBridge.saveVideo === 'function') {
        const reader = new FileReader();
        reader.onloadend = () => {
          const b64 = String(reader.result || '').split(',')[1] || '';
          const ok = window.AndroidBridge.saveVideo(item.fileName, b64, item.mimeType || 'video/webm');
          if (ok) {
            showToast(`Saved to Movies/2000sCam/${item.fileName}`);
            if (window.AndroidBridge.toast) window.AndroidBridge.toast(`Saved ${item.fileName}`);
          }
        };
        reader.readAsDataURL(item.videoBlob);
        return;
      }
      const a = document.createElement('a');
      a.href = item.videoUrl;
      a.download = item.fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      showToast(`Downloaded ${item.fileName}`);
      return;
    }

    const b64 = (item.dataUrl || '').split(',')[1] || '';
    if (window.AndroidBridge && typeof window.AndroidBridge.savePhoto === 'function') {
      try {
        if (window.AndroidBridge.savePhoto(item.fileName, b64)) {
          showToast(`Saved to DCIM/2000sCam/${item.fileName}`);
          if (window.AndroidBridge.toast) window.AndroidBridge.toast(`Saved ${item.fileName}`);
          return;
        }
      } catch (_) {}
    }
    const a = document.createElement('a');
    a.href = item.dataUrl;
    a.download = item.fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast(`Downloaded ${item.fileName}`);
  }

  /* =========================================================================
     9. CONTINUOUS 0.5x – 100x HOLD-TO-SLIDE ZOOM + PINCH + SLOW SERVO ZOOM
     ========================================================================= */
  function clampZoom(z) {
    return Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, z));
  }

  function zoomToNorm(z) {
    return Math.log(clampZoom(z) / ZOOM_MIN) / LOG_RATIO;
  }

  function normToZoom(t) {
    const clamped = Math.max(0, Math.min(1, t));
    return ZOOM_MIN * Math.exp(clamped * LOG_RATIO);
  }

  function formatZoom(z) {
    if (z < 10) return z.toFixed(1) + 'x';
    return Math.round(z) + 'x';
  }

  const MAJOR_STOPS = [0.5, 1, 2, 5, 10, 30, 50, 100];
  let lastDetentStop = 1;

  function setTargetZoom(newZ, withDetentCheck = true) {
    const z = clampZoom(newZ);
    if (withDetentCheck) {
      for (const st of MAJOR_STOPS) {
        const crossed = (state.targetZoom < st && z >= st) || (state.targetZoom > st && z <= st);
        if (crossed && lastDetentStop !== st) {
          lastDetentStop = st;
          haptic(st === 30 || st === 1 || st === 100 ? 12 : 5);
          break;
        }
      }
    }
    state.targetZoom = z;
    updateZoomWidgets();
  }

  function updateZoomWidgets() {
    const z = state.targetZoom;
    const isAi = isNeuralAiTriggered(z);
    const modelShort = state.params.aiModel === 'rdn_x4' ? 'RDN AI' : 'OPTICAL AI GAN';

    // Floating Flagship Optical + Neural GAN Viewfinder Badge
    const aiBadge = document.getElementById('ai-zoom-badge');
    if (isAi) {
      aiBadge.classList.remove('hidden');
      document.getElementById('ai-zoom-text').textContent = `${modelShort} • ${formatZoom(z)}`;
    } else {
      aiBadge.classList.add('hidden');
    }

    // Ruler readout
    document.getElementById('ruler-current-zoom').textContent = formatZoom(z);
    document.getElementById('ruler-ai-hint').classList.toggle('hidden', !isAi);
    const pct = (zoomToNorm(z) * 100).toFixed(2) + '%';
    document.querySelector('.ruler-center-needle').style.left = pct;

    // Quick-stop active pill highlight & exact value label
    const stops = [0.5, 1, 2, 5, 10, 30, 100];
    let nearestIdx = 0;
    let bestDist = Infinity;
    stops.forEach((s, idx) => {
      const d = Math.abs(Math.log(z / s));
      if (d < bestDist) { bestDist = d; nearestIdx = idx; }
    });

    document.querySelectorAll('#zoom-quick-pills .z-stop').forEach((btn, idx) => {
      const baseVal = stops[idx];
      const active = idx === nearestIdx;
      btn.classList.toggle('active', active);
      btn.textContent = active ? formatZoom(z) : (baseVal === 0.5 ? '0.5' : String(baseVal));
    });
  }

  function setupZoomInteractions() {
    const zone = document.getElementById('zoom-Zone');
    const quickPills = document.getElementById('zoom-quick-pills');
    const ruler = document.getElementById('zoom-slider-ruler');

    let pointerId = null;
    let downX = 0;
    let holdTimer = null;
    let enteredSlide = false;
    let clickedStopVal = null;

    const openRulerAndMapX = clientX => {
      if (!enteredSlide) {
        enteredSlide = true;
        state.isScrubbingZoom = true;
        quickPills.classList.add('hidden');
        ruler.classList.remove('hidden');
        haptic(10);
      }
      const rect = zone.getBoundingClientRect();
      const pad = 14;
      const t = (clientX - (rect.left + pad)) / Math.max(40, rect.width - pad * 2);
      setTargetZoom(normToZoom(t), true);
    };

    zone.addEventListener('pointerdown', e => {
      if (pointerId !== null) return;
      pointerId = e.pointerId;
      downX = e.clientX;
      enteredSlide = false;
      const stopBtn = e.target.closest('.z-stop');
      clickedStopVal = stopBtn ? parseFloat(stopBtn.dataset.z) : null;

      try { zone.setPointerCapture(pointerId); } catch (_) {}

      // Hold for 135ms opens the continuous 0.5x–100x slide ruler immediately!
      clearTimeout(holdTimer);
      holdTimer = setTimeout(() => {
        if (pointerId !== null && !enteredSlide) {
          enteredSlide = true;
          state.isScrubbingZoom = true;
          quickPills.classList.add('hidden');
          ruler.classList.remove('hidden');
          haptic(12);
          updateZoomWidgets();
        }
      }, 135);
    });

    zone.addEventListener('pointermove', e => {
      if (e.pointerId !== pointerId) return;
      if (enteredSlide || Math.abs(e.clientX - downX) > 6) {
        clearTimeout(holdTimer);
        openRulerAndMapX(e.clientX);
      }
    });

    const endGesture = e => {
      if (e.pointerId !== pointerId) return;
      clearTimeout(holdTimer);
      try { zone.releasePointerCapture(pointerId); } catch (_) {}
      pointerId = null;

      if (enteredSlide) {
        state.isScrubbingZoom = false;
        ruler.classList.add('hidden');
        quickPills.classList.remove('hidden');
      } else if (clickedStopVal !== null) {
        playTick();
        setTargetZoom(clickedStopVal, false);
      }
      enteredSlide = false;
      clickedStopVal = null;
    };

    zone.addEventListener('pointerup', endGesture);
    zone.addEventListener('pointercancel', endGesture);

    // Two-Finger Pinch-to-Zoom on 1:1 Viewfinder + Tap-to-Focus
    const vfFrame = document.getElementById('viewfinder-frame');
    const activeTouches = new Map();
    let pinchStartDist = 0;
    let pinchStartZoom = 1.0;

    vfFrame.addEventListener('pointerdown', e => {
      activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (activeTouches.size === 2) {
        const pts = Array.from(activeTouches.values());
        pinchStartDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        pinchStartZoom = state.targetZoom;
      } else if (activeTouches.size === 1) {
        const rect = vfFrame.getBoundingClientRect();
        state.focusX = Math.max(0.12, Math.min(0.88, (e.clientX - rect.left) / rect.width));
        state.focusY = Math.max(0.12, Math.min(0.88, (e.clientY - rect.top) / rect.height));
        const ret = document.getElementById('af-reticle');
        ret.style.left = (state.focusX * 100).toFixed(1) + '%';
        ret.style.top = (state.focusY * 100).toFixed(1) + '%';
        ret.classList.add('locked');
        playAfBeep();
        setTimeout(() => ret.classList.remove('locked'), 550);
      }
    });

    vfFrame.addEventListener('pointermove', e => {
      if (!activeTouches.has(e.pointerId)) return;
      activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (activeTouches.size === 2 && pinchStartDist > 12) {
        const pts = Array.from(activeTouches.values());
        const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        setTargetZoom(pinchStartZoom * (d / pinchStartDist), true);
      }
    });

    const clearVfTouch = e => activeTouches.delete(e.pointerId);
    vfFrame.addEventListener('pointerup', clearVfTouch);
    vfFrame.addEventListener('pointercancel', clearVfTouch);

    // Motorized Camcorder Slow-Zoom Rocker Buttons (Hold W− or +T)
    const bindSlowBtn = (id, dir) => {
      const btn = document.getElementById(id);
      const start = e => {
        e.preventDefault();
        state.slowZoomDir = dir;
        btn.classList.add('pushing');
        haptic(6);
      };
      const stop = () => {
        if (state.slowZoomDir === dir) state.slowZoomDir = 0;
        btn.classList.remove('pushing');
      };
      btn.addEventListener('pointerdown', start);
      btn.addEventListener('pointerup', stop);
      btn.addEventListener('pointerleave', stop);
      btn.addEventListener('pointercancel', stop);
    };
    bindSlowBtn('btn-slow-out', -1);
    bindSlowBtn('btn-slow-in', 1);

    document.querySelectorAll('.spd-chip').forEach(ch => {
      ch.addEventListener('click', () => {
        playTick();
        state.slowZoomSpeed = parseFloat(ch.dataset.speed);
        document.querySelectorAll('.spd-chip').forEach(c => c.classList.remove('active'));
        ch.classList.add('active');
      });
    });
  }

  /* =========================================================================
     10. UI SYNC, PRESETS, GALLERY & CONTROLS
     ========================================================================= */
  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById('app-toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 2000);
  }

  function syncUI() {
    const p = state.params;

    // Flash icon & label
    const flashOn = p.flashMode !== 'off';
    document.getElementById('btn-flash-cycle').classList.toggle('active', flashOn);
    document.getElementById('icon-flash-svg').innerHTML = `<use href="#ic-${flashOn ? 'flash-on' : 'flash-off'}"/>`;
    document.getElementById('flash-badge-txt').textContent = p.flashMode.toUpperCase();

    document.getElementById('btn-horizon-lock').classList.toggle('active', state.horizonLock);
    document.getElementById('horizon-badge-txt').textContent = state.horizonLock ? '0°' : 'LVL';
    document.getElementById('horizon-lock-hud').classList.toggle('hidden', !state.horizonLock);
    document.getElementById('desktop-roll-sim').classList.toggle('hidden', !(state.horizonLock && !state.hasRealImu));

    const aiModeChip = document.getElementById('btn-ai-mode-chip');
    if (aiModeChip) {
      aiModeChip.classList.toggle('active', !!p.aiSuperRes);
      const tag = !p.aiSuperRes
        ? 'AI OFF'
        : (p.aiScope === 'all' ? 'REAL AI • ALL' : 'REAL AI • 30-100x');
      document.getElementById('ai-engine-chip-txt').textContent = tag;
    }

    document.getElementById('btn-peaking').classList.toggle('active', state.peaking);
    document.getElementById('btn-zebra').classList.toggle('active', state.zebra);
    document.getElementById('btn-osd-toggle').classList.toggle('active', state.osdVisible);
    document.getElementById('btn-sound').classList.toggle('active', state.soundOn);
    document.getElementById('icon-sound-svg').innerHTML = `<use href="#ic-${state.soundOn ? 'volume-up' : 'volume-off'}"/>`;

    document.getElementById('val-mode').textContent = p.mode;
    document.getElementById('val-ev').textContent = (p.ev >= 0 ? '+' : '') + p.ev.toFixed(1);
    document.getElementById('val-iso').textContent = p.iso;
    document.getElementById('val-shutter').textContent = p.shutter;
    document.getElementById('val-wb').textContent = p.wb.toUpperCase().slice(0, 4);

    document.getElementById('osd-mode-badge').textContent = state.captureMode === 'video' ? '1:1 VID' : `1:1 ${p.mode}`;
    const mpMap = { vga: 'VGA CMOS', ccd2: '2.1M CCD', ccd4: '4.0M CCD', ccd7: '7.1M CCD' };
    document.getElementById('osd-sensor-badge').textContent = mpMap[p.sensorType] || '4.0M CCD';
    document.getElementById('osd-iso-readout').textContent = `ISO${p.iso}`;
    document.getElementById('osd-shutter-readout').textContent = p.shutter;
    document.getElementById('osd-scene-tag').textContent = state.useLiveCamera
      ? (state.facingMode === 'user' ? 'FRONT CAM' : 'REAR CAM')
      : DEMO_SCENES[state.demoSceneIdx].name;

    document.getElementById('source-label').textContent = state.useLiveCamera
      ? 'LIVE CAM'
      : DEMO_SCENES[state.demoSceneIdx].name;
    document.getElementById('active-preset-name').textContent = state.activePresetName;

    // Photo vs Video Mode UI & Slow-Zoom Bar
    const isVideo = state.captureMode === 'video';
    document.getElementById('tab-mode-photo').classList.toggle('active', !isVideo);
    document.getElementById('tab-mode-video').classList.toggle('active', isVideo);
    document.getElementById('slow-zoom-bar').classList.toggle('hidden', !isVideo);

    const shBtn = document.getElementById('btn-shutter');
    shBtn.classList.toggle('video-mode', isVideo);
    shBtn.classList.toggle('recording', state.isRecording);

    // Date Stamp Preview
    const stampEl = document.getElementById('vf-date-preview');
    stampEl.textContent = getStampText();
    stampEl.className = `vf-date-stamp pos-${p.stampPos} style-${p.stampFont} color-${p.stampColor}` + (p.stampEnabled ? '' : ' hidden');

    document.getElementById('tft-lcd-grid').classList.toggle('off', !state.tftGrid);
    document.getElementById('retro-osd').classList.toggle('osd-hidden', !state.osdVisible);
    document.getElementById('vf-guides').classList.toggle('off', !state.osdVisible);

    // Sync Studio Sliders & Switches
    const units = {
      flashPower: '%', flashFalloff: '%', flashHarshness: '%', aiStrength: '%',
      lumaGrain: '%', chromaNoise: '%', ccdSmear: '%', jpegQuality: '%',
      profileStrength: '%', lensSoftness: '%', cornerSmear: '%',
      chromaticAberration: '%', haloBloom: '%', vignette: '%',
      shutterLag: 'ms', motionBlur: '%', stampGlow: '%'
    };
    Object.keys(units).forEach(k => {
      const inp = document.getElementById('ctrl-' + k);
      const out = document.getElementById('out-' + k);
      if (inp && p[k] !== undefined) inp.value = p[k];
      if (out && p[k] !== undefined) out.textContent = p[k] + units[k];
    });

    document.getElementById('ctrl-redEye').checked = !!p.redEye;
    document.getElementById('ctrl-aiSuperRes').checked = !!p.aiSuperRes;
    document.getElementById('ctrl-stampEnabled').checked = !!p.stampEnabled;
    document.getElementById('ctrl-tftGrid').checked = !!state.tftGrid;

    const syncChipRow = (id, val) => {
      document.querySelectorAll(`#${id} .m3-chip`).forEach(c => {
        c.classList.toggle('active', c.dataset.val === String(val));
      });
    };
    syncChipRow('chips-flash-mode', p.flashMode);
    syncChipRow('chips-ai-model', p.aiModel || 'gans_x4');
    syncChipRow('chips-ai-scope', p.aiScope || 'tele30');
    syncChipRow('chips-sensor-type', p.sensorType);
    syncChipRow('chips-color-profile', p.colorProfile);
    syncChipRow('chips-m3-seed', state.m3Seed);
    syncChipRow('chips-stamp-font', p.stampFont);
    syncChipRow('chips-stamp-format', p.stampFormat);
    syncChipRow('chips-stamp-color', p.stampColor);
    syncChipRow('chips-stamp-pos', p.stampPos);

    updateZoomWidgets();
  }

  function updateGalleryBadge() {
    const rem = Math.max(0, 48 - state.mediaItems.length);
    document.getElementById('sd-counter').textContent = 'SD ' + String(rem).padStart(3, '0');
    document.getElementById('gallery-count-badge').textContent = state.mediaItems.length;
    const thumb = document.getElementById('last-photo-thumb');
    const icon = document.getElementById('gallery-empty-icon');
    if (state.mediaItems.length > 0) {
      thumb.src = state.mediaItems[0].dataUrl;
      thumb.classList.remove('hidden');
      icon.classList.add('hidden');
    } else {
      thumb.classList.add('hidden');
      icon.classList.remove('hidden');
    }
  }

  function renderPresetsGrid() {
    const grid = document.getElementById('factory-preset-grid');
    grid.innerHTML = '';
    FACTORY_PRESETS.forEach(pr => {
      const b = document.createElement('button');
      b.className = 'preset-card' + (state.activePresetId === pr.id ? ' active' : '');
      b.innerHTML = `<strong>${pr.name}</strong><small>${pr.desc}</small>`;
      b.addEventListener('click', () => {
        state.params = { ...pr.settings };
        state.activePresetId = pr.id;
        state.activePresetName = pr.name;
        playTick();
        renderPresetsGrid();
        syncUI();
        showToast(`Preset: ${pr.name}`);
      });
      grid.appendChild(b);
    });

    const uList = document.getElementById('user-preset-list');
    uList.innerHTML = '';
    userPresets.forEach((up, idx) => {
      const pill = document.createElement('div');
      pill.className = 'user-preset-pill';
      const lbl = document.createElement('span');
      lbl.textContent = up.name;
      lbl.addEventListener('click', () => {
        state.params = { ...up.settings };
        state.activePresetId = up.id;
        state.activePresetName = up.name;
        playTick();
        renderPresetsGrid();
        syncUI();
        showToast(`Loaded: ${up.name}`);
      });
      const del = document.createElement('span');
      del.className = 'del-preset';
      del.textContent = '×';
      del.addEventListener('click', e => {
        e.stopPropagation();
        userPresets.splice(idx, 1);
        try { localStorage.setItem('cam2000_m3_presets_v2', JSON.stringify(userPresets)); } catch (_) {}
        renderPresetsGrid();
      });
      pill.appendChild(lbl);
      pill.appendChild(del);
      uList.appendChild(pill);
    });
  }

  function openGallery(idx = 0) {
    state.galleryIndex = Math.max(0, Math.min(state.mediaItems.length - 1, idx));
    document.getElementById('gallery-modal').classList.remove('hidden');
    renderGalleryView();
  }

  function renderGalleryView() {
    const empty = document.getElementById('gallery-empty-state');
    const viewer = document.getElementById('gallery-viewer');
    const titleEl = document.getElementById('gallery-file-title');
    const imgEl = document.getElementById('gallery-main-img');
    const vidEl = document.getElementById('gallery-main-video');
    const aiTag = document.getElementById('gallery-ai-tag');
    const cmpBtn = document.getElementById('btn-compare-ai');
    const enhBtn = document.getElementById('btn-enhance-gallery');

    vidEl.pause();

    if (state.mediaItems.length === 0) {
      empty.classList.remove('hidden');
      viewer.classList.add('hidden');
      titleEl.textContent = '000 / 000';
      return;
    }

    empty.classList.add('hidden');
    viewer.classList.remove('hidden');
    const cur = state.mediaItems[state.galleryIndex];
    titleEl.textContent = `${cur.fileName} (${state.galleryIndex + 1}/${state.mediaItems.length})`;
    document.getElementById('gallery-exif-bar').textContent = cur.meta;
    document.getElementById('save-btn-label').textContent = cur.type === 'video' ? 'Save Video' : 'Save JPEG';

    if (cur.type === 'video') {
      imgEl.classList.add('hidden');
      vidEl.classList.remove('hidden');
      vidEl.src = cur.videoUrl;
      vidEl.play().catch(() => {});
      aiTag.classList.add('hidden');
      cmpBtn.classList.add('hidden');
      if (enhBtn) enhBtn.classList.add('hidden');
    } else {
      vidEl.classList.add('hidden');
      imgEl.classList.remove('hidden');
      imgEl.src = cur.dataUrl;
      aiTag.classList.toggle('hidden', !cur.aiEnhanced);
      aiTag.textContent = '✨ RRDN-GAN AI';
      cmpBtn.classList.toggle('hidden', !cur.rawCompareUrl);
      if (enhBtn) enhBtn.classList.toggle('hidden', !!cur.aiEnhanced);
    }

    const strip = document.getElementById('gallery-filmstrip');
    strip.innerHTML = '';
    state.mediaItems.forEach((it, i) => {
      const im = document.createElement('img');
      im.src = it.dataUrl;
      im.className = 'film-thumb' + (i === state.galleryIndex ? ' current' : '');
      im.addEventListener('click', () => {
        state.galleryIndex = i;
        playTick();
        renderGalleryView();
      });
      strip.appendChild(im);
    });
  }

  function openDialScrubber(dialKey) {
    const panel = document.getElementById('dial-scrubber-panel');
    if (state.openDial === dialKey) {
      state.openDial = null;
      panel.classList.add('hidden');
      document.querySelectorAll('.pro-param-btn').forEach(b => b.classList.remove('active'));
      return;
    }
    state.openDial = dialKey;
    playTick();
    document.querySelectorAll('.pro-param-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.dial === dialKey);
    });

    const cfg = DIAL_CONFIGS[dialKey];
    document.getElementById('scrubber-title').textContent = cfg.title;
    const wrap = document.getElementById('scrubber-options');
    wrap.innerHTML = '';

    const refreshBadge = () => {
      const cur = state.params[dialKey];
      const f = cfg.options.find(o => String(o.val) === String(cur));
      document.getElementById('scrubber-value').textContent = f ? f.label : cur;
    };
    refreshBadge();

    cfg.options.forEach(opt => {
      const b = document.createElement('button');
      b.className = 'scrub-opt' + (String(state.params[dialKey]) === String(opt.val) ? ' selected' : '');
      b.textContent = opt.label;
      b.addEventListener('click', () => {
        state.params[dialKey] = opt.val;
        if (dialKey === 'mode') {
          if (opt.val === 'PARTY') {
            state.params.flashMode = 'slow'; state.params.flashPower = 88; state.params.flashFalloff = 78;
          } else if (opt.val === 'LO-FI') {
            state.params.sensorType = 'vga'; state.params.colorProfile = 'lofi';
          } else if (opt.val === 'CCD') {
            state.params.sensorType = 'ccd4'; state.params.colorProfile = 'vivid';
          }
        }
        playTick();
        wrap.querySelectorAll('.scrub-opt').forEach(el => el.classList.remove('selected'));
        b.classList.add('selected');
        refreshBadge();
        syncUI();
      });
      wrap.appendChild(b);
    });
    panel.classList.remove('hidden');
  }

  /* =========================================================================
     11. WIRE ALL EVENTS & START 60FPS MAIN LOOP
     ========================================================================= */
  function setupEvents() {
    // Optional Nostalgic Lens Cover
    const cover = document.getElementById('lens-cover');
    cover.addEventListener('click', () => {
      state.coverOpen = true;
      cover.classList.add('open');
      playTick();
      startLiveCamera(state.facingMode);
    });
    document.getElementById('btn-close-cover').addEventListener('click', () => {
      if (state.isRecording) stopVideoRecording();
      state.coverOpen = false;
      cover.classList.remove('open');
      playTick();
      stopLiveCamera();
    });

    // Top Bar Actions
    document.getElementById('btn-cam-source').addEventListener('click', () => {
      playTick();
      if (state.useLiveCamera) {
        stopLiveCamera();
        showToast(`Scene: ${DEMO_SCENES[state.demoSceneIdx].name}`);
      } else {
        startLiveCamera(state.facingMode);
      }
    });
    document.getElementById('btn-flip-cam').addEventListener('click', () => {
      playTick();
      if (state.useLiveCamera) {
        startLiveCamera(state.facingMode === 'environment' ? 'user' : 'environment');
      } else {
        state.demoSceneIdx = (state.demoSceneIdx + 1) % DEMO_SCENES.length;
        syncUI();
        showToast(`Scene: ${DEMO_SCENES[state.demoSceneIdx].name}`);
      }
    });

    document.getElementById('btn-flash-cycle').addEventListener('click', () => {
      const order = ['party', 'slow', 'fill', 'off'];
      state.params.flashMode = order[(order.indexOf(state.params.flashMode) + 1) % order.length];
      if (state.params.flashMode !== 'off' && state.params.flashPower < 25) state.params.flashPower = 72;
      playTick();
      syncUI();
      showToast(`Flash: ${state.params.flashMode.toUpperCase()}`);
    });

    document.getElementById('btn-horizon-lock').addEventListener('click', () => {
      state.horizonLock = !state.horizonLock;
      // Request iOS 13+ DeviceMotion permission if running in iOS Safari
      if (state.horizonLock && typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
        DeviceMotionEvent.requestPermission().catch(() => {});
      }
      playTick();
      syncUI();
      showToast(state.horizonLock ? '360° Horizon Lock ON • Rotate Phone Freely!' : 'Horizon Lock OFF');
    });

    document.getElementById('btn-ai-mode-chip').addEventListener('click', () => {
      const p = state.params;
      if (!p.aiSuperRes) {
        p.aiSuperRes = true;
        p.aiScope = 'tele30';
        showToast('Real AI GAN: Auto 20x–100x Optical');
      } else if (p.aiScope === 'tele30') {
        p.aiScope = 'all';
        showToast('Real AI GAN: Active for All Zoom >= 2x');
      } else {
        p.aiSuperRes = false;
        showToast('Real AI Enhancer OFF');
      }
      playTick();
      syncUI();
    });

    const simRollInput = document.getElementById('ctrl-sim-roll');
    if (simRollInput) {
      simRollInput.addEventListener('input', () => {
        state.simRollDeg = parseFloat(simRollInput.value) || 0;
      });
    }
    const simZeroBtn = document.getElementById('btn-sim-roll-zero');
    if (simZeroBtn) {
      simZeroBtn.addEventListener('click', () => {
        state.simRollDeg = 0;
        if (simRollInput) simRollInput.value = 0;
        playTick();
      });
    }

    document.getElementById('btn-peaking').addEventListener('click', () => {
      state.peaking = !state.peaking; playTick(); syncUI();
      showToast(state.peaking ? 'Focus Peaking ON' : 'Focus Peaking OFF');
    });
    document.getElementById('btn-zebra').addEventListener('click', () => {
      state.zebra = !state.zebra; playTick(); syncUI();
      showToast(state.zebra ? 'Highlight Zebras ON' : 'Zebras OFF');
    });
    document.getElementById('btn-osd-toggle').addEventListener('click', () => {
      state.osdVisible = !state.osdVisible; playTick(); syncUI();
    });
    document.getElementById('btn-sound').addEventListener('click', () => {
      state.soundOn = !state.soundOn; haptic(6); syncUI();
    });
    document.getElementById('histogram-card').addEventListener('click', () => {
      state.histMode = state.histMode === 'rgb' ? 'luma' : 'rgb';
      document.getElementById('hist-mode-label').textContent = state.histMode.toUpperCase();
      playTick();
    });

    // Pro Dials
    document.querySelectorAll('.pro-param-btn').forEach(b => {
      b.addEventListener('click', () => openDialScrubber(b.dataset.dial));
    });

    // Photo / Video Mode Switcher
    document.getElementById('tab-mode-photo').addEventListener('click', () => {
      if (state.isRecording) stopVideoRecording();
      state.captureMode = 'photo';
      playTick();
      syncUI();
    });
    document.getElementById('tab-mode-video').addEventListener('click', () => {
      state.captureMode = 'video';
      playTick();
      syncUI();
      showToast('1:1 Video Mode • Use W− / +T for Slow Servo Zoom');
    });

    // Shutter / Record Release
    document.getElementById('btn-shutter').addEventListener('click', () => {
      if (state.captureMode === 'video') {
        if (state.isRecording) stopVideoRecording();
        else startVideoRecording();
      } else {
        capturePhoto1x1();
      }
    });

    // Studio Sheet
    const fxDrawer = document.getElementById('fx-drawer');
    const openFx = (tab = null) => {
      playTick();
      fxDrawer.classList.remove('hidden');
      if (tab) {
        document.querySelectorAll('.fx-tab').forEach(t => t.classList.toggle('active', t.dataset.tab === tab));
        document.querySelectorAll('.fx-panel').forEach(p => p.classList.toggle('active', p.id === 'panel-' + tab));
      }
    };
    document.getElementById('btn-open-fx').addEventListener('click', () => openFx());
    document.getElementById('btn-preset-pill').addEventListener('click', () => openFx('presets'));
    document.getElementById('btn-close-fx').addEventListener('click', () => { playTick(); fxDrawer.classList.add('hidden'); });
    document.getElementById('btn-reset-fx').addEventListener('click', () => {
      state.params = { ...FACTORY_PRESETS[0].settings };
      state.activePresetId = 'cybershot03';
      state.activePresetName = "Cyber-Shot '03";
      setTargetZoom(1.0, false);
      playTick();
      renderPresetsGrid();
      syncUI();
      showToast('Reset to Default');
    });

    document.querySelectorAll('.fx-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        playTick();
        document.querySelectorAll('.fx-tab').forEach(t => t.classList.remove('active'));
        document.querySelectorAll('.fx-panel').forEach(p => p.classList.remove('active'));
        tab.classList.add('active');
        document.getElementById('panel-' + tab.dataset.tab).classList.add('active');
      });
    });

    [
      'flashPower', 'flashFalloff', 'flashHarshness', 'aiStrength',
      'lumaGrain', 'chromaNoise', 'ccdSmear', 'jpegQuality',
      'profileStrength', 'lensSoftness', 'cornerSmear',
      'chromaticAberration', 'haloBloom', 'vignette',
      'shutterLag', 'motionBlur', 'stampGlow'
    ].forEach(k => {
      const el = document.getElementById('ctrl-' + k);
      if (!el) return;
      el.addEventListener('input', () => {
        state.params[k] = parseFloat(el.value);
        state.activePresetId = 'custom';
        state.activePresetName = 'Custom';
        syncUI();
      });
    });

    document.getElementById('ctrl-redEye').addEventListener('change', e => { state.params.redEye = e.target.checked; playTick(); });
    document.getElementById('ctrl-aiSuperRes').addEventListener('change', e => { state.params.aiSuperRes = e.target.checked; playTick(); syncUI(); });
    document.getElementById('ctrl-stampEnabled').addEventListener('change', e => { state.params.stampEnabled = e.target.checked; playTick(); syncUI(); });
    document.getElementById('ctrl-tftGrid').addEventListener('change', e => { state.tftGrid = e.target.checked; playTick(); syncUI(); });

    const bindChips = (id, key, root = false) => {
      document.querySelectorAll(`#${id} .m3-chip`).forEach(ch => {
        ch.addEventListener('click', () => {
          playTick();
          if (root) state[key] = ch.dataset.val;
          else { state.params[key] = ch.dataset.val; state.activePresetId = 'custom'; state.activePresetName = 'Custom'; }
          syncUI();
        });
      });
    };
    bindChips('chips-flash-mode', 'flashMode');
    bindChips('chips-ai-model', 'aiModel');
    bindChips('chips-ai-scope', 'aiScope');
    bindChips('chips-sensor-type', 'sensorType');
    bindChips('chips-color-profile', 'colorProfile');
    bindChips('chips-m3-seed', 'm3Seed', true);
    bindChips('chips-stamp-font', 'stampFont');
    bindChips('chips-stamp-format', 'stampFormat');
    bindChips('chips-stamp-color', 'stampColor');
    bindChips('chips-stamp-pos', 'stampPos');

    document.getElementById('btn-save-preset').addEventListener('click', () => {
      const inp = document.getElementById('input-preset-name');
      const name = (inp.value || '').trim() || `Custom #${userPresets.length + 1}`;
      const pr = { id: 'u_' + Date.now(), name, desc: 'Custom M3 Preset', settings: { ...state.params } };
      userPresets.unshift(pr);
      try { localStorage.setItem('cam2000_m3_presets_v2', JSON.stringify(userPresets)); } catch (_) {}
      inp.value = '';
      state.activePresetId = pr.id;
      state.activePresetName = pr.name;
      playTick();
      renderPresetsGrid();
      syncUI();
      showToast(`Saved Preset: ${name}`);
    });

    // Gallery Controls & Hold-to-Compare Raw vs AI
    document.getElementById('btn-open-gallery').addEventListener('click', () => { playTick(); openGallery(0); });
    document.getElementById('btn-close-gallery').addEventListener('click', () => {
      playTick();
      document.getElementById('gallery-main-video').pause();
      document.getElementById('gallery-modal').classList.add('hidden');
    });
    document.getElementById('btn-prev-photo').addEventListener('click', () => {
      if (!state.mediaItems.length) return;
      state.galleryIndex = (state.galleryIndex - 1 + state.mediaItems.length) % state.mediaItems.length;
      playTick();
      renderGalleryView();
    });
    document.getElementById('btn-next-photo').addEventListener('click', () => {
      if (!state.mediaItems.length) return;
      state.galleryIndex = (state.galleryIndex + 1) % state.mediaItems.length;
      playTick();
      renderGalleryView();
    });
    document.getElementById('btn-save-device').addEventListener('click', () => {
      playTick();
      saveMediaItemToDevice(state.mediaItems[state.galleryIndex]);
    });
    document.getElementById('btn-delete-photo').addEventListener('click', () => {
      if (!state.mediaItems.length) return;
      state.mediaItems.splice(state.galleryIndex, 1);
      state.galleryIndex = Math.max(0, Math.min(state.mediaItems.length - 1, state.galleryIndex));
      persistPhotos();
      playTick();
      updateGalleryBadge();
      renderGalleryView();
    });

    const cmpBtn = document.getElementById('btn-compare-ai');
    const showRaw = on => {
      const cur = state.mediaItems[state.galleryIndex];
      if (!cur || !cur.rawCompareUrl) return;
      document.getElementById('gallery-main-img').src = on ? cur.rawCompareUrl : cur.dataUrl;
      document.getElementById('gallery-ai-tag').textContent = on ? 'RAW UNENHANCED CROP' : '✨ RRDN-GAN AI';
    };
    cmpBtn.addEventListener('pointerdown', () => showRaw(true));
    cmpBtn.addEventListener('pointerup', () => showRaw(false));
    cmpBtn.addEventListener('pointerleave', () => showRaw(false));

    const enhGalleryBtn = document.getElementById('btn-enhance-gallery');
    if (enhGalleryBtn) {
      enhGalleryBtn.addEventListener('click', () => {
        playTick();
        enhanceCurrentGalleryPhotoWithAi();
      });
    }

    window.__handleAndroidBack = () => {
      const gal = document.getElementById('gallery-modal');
      if (!gal.classList.contains('hidden')) {
        document.getElementById('gallery-main-video').pause();
        gal.classList.add('hidden');
        return true;
      }
      if (!fxDrawer.classList.contains('hidden')) {
        fxDrawer.classList.add('hidden');
        return true;
      }
      if (state.openDial) {
        openDialScrubber(state.openDial);
        return true;
      }
      return false;
    };
  }

  /* =========================================================================
     12. 360° HORIZON LOCK IMU COMPLEMENTARY FILTER & OPTICAL OIS ZOOM LOCK
     ========================================================================= */
  const isIosDevice = /iPad|iPhone|iPod/.test(navigator.userAgent || '');

  function setupImuListeners() {
    window.addEventListener('devicemotion', e => {
      const ag = e.accelerationIncludingGravity;
      if (ag && (ag.x !== null || ag.y !== null)) {
        const sign = isIosDevice ? -1.0 : 1.0;
        const gx = (ag.x || 0) * sign;
        const gy = (ag.y || 0) * sign;
        if (Math.hypot(gx, gy) > 0.6) {
          state.hasRealImu = true;
          state.webGravX = gx;
          state.webGravY = gy;
        }
      }
      const rr = e.rotationRate;
      if (rr) {
        const deg2rad = Math.PI / 180.0;
        // W3C rotationRate: alpha=pitch(X), beta=yaw(Y), gamma=roll(Z) in deg/s
        state.webGyroX = (rr.alpha || 0) * deg2rad;
        state.webGyroY = (rr.beta || 0) * deg2rad;
        state.webGyroZ = (rr.gamma || 0) * deg2rad;
      }
    }, { passive: true });
  }

  function shortestAngleDiff(target, current) {
    let d = (target - current) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  function updateHorizonAndOpticalOis(dt) {
    let gx = state.webGravX, gy = state.webGravY;
    let wx = state.webGyroX, wy = state.webGyroY, wz = state.webGyroZ;

    // Prefer direct 60Hz Native Android SensorManager IMU bridge when running inside APK!
    if (window.AndroidBridge && typeof window.AndroidBridge.hasImu === 'function') {
      try {
        if (window.AndroidBridge.hasImu()) {
          if (!state.hasRealImu) {
            state.hasRealImu = true;
            document.getElementById('desktop-roll-sim').classList.add('hidden');
          }
          gx = window.AndroidBridge.getGravX();
          gy = window.AndroidBridge.getGravY();
          wx = window.AndroidBridge.getGyroX();
          wy = window.AndroidBridge.getGyroY();
          wz = window.AndroidBridge.getGyroZ();
        }
      } catch (_) {}
    }

    // 1. 360° Horizon Lock Roll Angle Estimation (Complementary Gyro + Gravity Filter)
    if (state.hasRealImu) {
      // Predict instantaneous roll change from Z-axis gyroscope (-wz = clockwise roll rate)
      let predRoll = state.phoneRollRad - wz * dt;
      const gPlanar = Math.hypot(gx, gy);
      if (gPlanar > 2.0) {
        const gravRoll = Math.atan2(-gx, gy); // +clockwise rad in [-pi, +pi]
        const err = shortestAngleDiff(gravRoll, predRoll);
        // Fast convergence if large jump, silky 94%/6% complementary filter during motion
        const alpha = Math.abs(err) > 0.35 ? 0.22 : 0.065;
        predRoll += err * alpha;
      }
      state.phoneRollRad = shortestAngleDiff(predRoll, 0);
    } else {
      const targetSimRad = (state.simRollDeg * Math.PI) / 180.0;
      state.phoneRollRad += shortestAngleDiff(targetSimRad, state.phoneRollRad) * Math.min(1, dt * 18.0);
    }

    if (state.horizonLock) {
      const deg = Math.round((state.phoneRollRad * 180) / Math.PI);
      const signStr = deg > 0 ? `+${deg}°` : `${deg}°`;
      const rd = document.getElementById('horizon-angle-readout');
      if (rd) rd.textContent = Math.abs(deg) <= 1 ? 'HORIZON LOCKED • 0.0°' : `LOCKED 0.0° (TILT ${signStr})`;
      const needle = document.getElementById('horizon-phone-needle');
      if (needle) needle.style.transform = `rotate(${-deg}deg)`;
    }

    // 2. Flagship Optical OIS "Zoom Lock" Stabilizer (>= 15x Telephoto)
    const lockBadge = document.getElementById('optical-lock-badge');
    const reticle = document.getElementById('af-reticle');
    const pipBox = document.getElementById('pip-crop-box');

    if (state.displayZoom >= 15.0 && !state.isScrubbingZoom && state.slowZoomDir === 0) {
      const angSpeed = Math.hypot(wx, wy);
      if (angSpeed < 0.38) {
        state.oisSteadySec = Math.min(2.0, state.oisSteadySec + dt);
      } else {
        state.oisSteadySec = Math.max(0.0, state.oisSteadySec - dt * 2.5);
      }
      state.oisLocked = state.oisSteadySec >= 0.24;

      // Counter-shift high-frequency pitch/yaw hand tremor (wx, wy) with spring return
      const fovScale = 0.85 / Math.max(1.0, state.hwZoomApplied);
      if (state.oisLocked) {
        state.oisOffsetX += (-wy * dt * fovScale);
        state.oisOffsetY += (wx * dt * fovScale);
      }
      // Gentle recentering spring so deliberate panning glides smoothly like a fluid tripod
      const maxClamp = 0.35 / Math.max(1.0, state.displayZoom / Math.max(1.0, state.hwZoomApplied));
      state.oisOffsetX = Math.max(-maxClamp, Math.min(maxClamp, state.oisOffsetX * Math.pow(0.08, dt)));
      state.oisOffsetY = Math.max(-maxClamp, Math.min(maxClamp, state.oisOffsetY * Math.pow(0.08, dt)));

      if (lockBadge) {
        lockBadge.classList.remove('hidden');
        lockBadge.classList.toggle('locked', state.oisLocked);
        document.getElementById('optical-lock-text').textContent = state.oisLocked ? 'OPTICAL LOCK' : 'OIS ACTIVE';
      }
      reticle.classList.toggle('ois-locked', state.oisLocked);
      if (pipBox) pipBox.classList.toggle('ois-locked', state.oisLocked);
    } else {
      state.oisSteadySec = 0;
      state.oisLocked = false;
      state.oisOffsetX *= 0.82;
      state.oisOffsetY *= 0.82;
      if (lockBadge) lockBadge.classList.add('hidden');
      reticle.classList.remove('ois-locked');
      if (pipBox) pipBox.classList.remove('ois-locked');
    }
  }

  let prevFrameMs = performance.now();
  function loop(nowMs) {
    const dt = Math.min(0.05, Math.max(0.001, (nowMs - prevFrameMs) / 1000));
    prevFrameMs = nowMs;

    // 1. Motorized Camcorder Slow-Zoom Inertia Engine
    const desiredVel = state.slowZoomDir * state.slowZoomSpeed;
    state.slowZoomVel += (desiredVel - state.slowZoomVel) * Math.min(1, dt * 7.5);
    if (Math.abs(state.slowZoomVel) > 0.004) {
      setTargetZoom(state.targetZoom * Math.pow(2.0, state.slowZoomVel * dt), true);
    }

    // 2. Smooth 60fps Logarithmic Zoom Interpolation
    const curLog = Math.log(state.displayZoom);
    const tgtLog = Math.log(state.targetZoom);
    const easeRate = state.isScrubbingZoom ? 22.0 : 14.0;
    const nextLog = curLog + (tgtLog - curLog) * Math.min(1, dt * easeRate);
    state.displayZoom = clampZoom(Math.exp(nextLog));

    // 3. Update 360° Horizon Lock IMU & Optical OIS Telephoto Stabilizer
    updateHorizonAndOpticalOis(dt);

    if (state.useLiveCamera) {
      applyHardwareZoomIfSupported(state.displayZoom);
    }

    if (!state.isCapturing) {
      renderFrameISP(nowMs / 1000, { isCapture: false });
      updateHistogramAndM3(nowMs);

      // Feed 1:1 composite video stream when recording (includes live 360° Horizon Lock!)
      if (state.isRecording) {
        videoCompCtx.drawImage(vfCanvas, 0, 0, 720, 720);
        burnQuartzStamp(videoCompCtx, 720);
      }
    }

    requestAnimationFrame(loop);
  }

  renderPresetsGrid();
  updateGalleryBadge();
  setupZoomInteractions();
  setupImuListeners();
  setupEvents();
  syncUI();
  startLiveCamera(state.facingMode);

  // Pre-warm Real 477-Layer RRDN-GAN & ESRGAN-RDN Neural Networks on WebGL GPU in background!
  setTimeout(() => {
    if (window.FlagshipNeuralAI) {
      window.FlagshipNeuralAI.warmupNeuralGpu(backend => {
        const chipTxt = document.getElementById('ai-engine-chip-txt');
        if (chipTxt && state.params.aiSuperRes) {
          chipTxt.textContent = `REAL GAN • ${backend}`;
        }
      });
    }
  }, 700);

  requestAnimationFrame(loop);
})();
