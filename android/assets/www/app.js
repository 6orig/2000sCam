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
     1. STATE, FACTORY PRESETS & PRO DIAL DEFINITIONS
     ========================================================================= */
  const FACTORY_PRESETS = [
    {
      id: 'cybershot03',
      name: "Cyber-Shot '03",
      desc: '4.0MP CCD • Vivid Digital • Xenon Party Flash',
      settings: {
        mode: 'P', ev: 0.0, iso: 200, shutter: '1/40', wb: 'awb', zoom: 1,
        flashMode: 'party', flashPower: 72, flashFalloff: 62, flashHarshness: 54, redEye: false,
        sensorType: 'ccd4', lumaGrain: 32, chromaNoise: 28, ccdSmear: 22, jpegQuality: 78,
        colorProfile: 'vivid', profileStrength: 82,
        lensSoftness: 24, cornerSmear: 34, chromaticAberration: 38, haloBloom: 34, vignette: 28,
        shutterLag: 180, motionBlur: 18,
        stampEnabled: true, stampFont: 'led', stampFormat: 'classic', stampColor: 'amber', stampPos: 'br', stampGlow: 68
      }
    },
    {
      id: 'houseparty04',
      name: "House Party '04",
      desc: 'Harsh Xenon • Dark Falloff • Slow-Sync & Red-Eye',
      settings: {
        mode: 'PARTY', ev: 0.3, iso: 400, shutter: '1/15', wb: 'tungsten', zoom: 1,
        flashMode: 'slow', flashPower: 92, flashFalloff: 82, flashHarshness: 76, redEye: true,
        sensorType: 'ccd4', lumaGrain: 48, chromaNoise: 44, ccdSmear: 18, jpegQuality: 70,
        colorProfile: 'tungsten', profileStrength: 85,
        lensSoftness: 30, cornerSmear: 42, chromaticAberration: 46, haloBloom: 52, vignette: 42,
        shutterLag: 240, motionBlur: 48,
        stampEnabled: true, stampFont: 'led', stampFormat: 'datetime', stampColor: 'amber', stampPos: 'br', stampGlow: 80
      }
    },
    {
      id: 'ixusnight05',
      name: "IXUS Night '05",
      desc: '7.1MP CCD • Cool Cyan Shadows • Purple Fringe',
      settings: {
        mode: 'M', ev: -0.3, iso: 800, shutter: '1/20', wb: 'fluorescent', zoom: 1,
        flashMode: 'fill', flashPower: 45, flashFalloff: 40, flashHarshness: 38, redEye: false,
        sensorType: 'ccd7', lumaGrain: 52, chromaNoise: 48, ccdSmear: 46, jpegQuality: 84,
        colorProfile: 'cyan', profileStrength: 88,
        lensSoftness: 18, cornerSmear: 30, chromaticAberration: 54, haloBloom: 58, vignette: 32,
        shutterLag: 140, motionBlur: 28,
        stampEnabled: true, stampFont: 'led', stampFormat: 'dots', stampColor: 'yellow', stampPos: 'br', stampGlow: 60
      }
    },
    {
      id: 'flipvga02',
      name: "Flip-Phone VGA '02",
      desc: '0.3MP CMOS • Crunchy JPEG • Heavy Lo-Fi Grain',
      settings: {
        mode: 'LO-FI', ev: 0.0, iso: 800, shutter: '1/25', wb: 'awb', zoom: 1,
        flashMode: 'off', flashPower: 0, flashFalloff: 0, flashHarshness: 45, redEye: false,
        sensorType: 'vga', lumaGrain: 68, chromaNoise: 72, ccdSmear: 0, jpegQuality: 38,
        colorProfile: 'lofi', profileStrength: 92,
        lensSoftness: 62, cornerSmear: 65, chromaticAberration: 64, haloBloom: 48, vignette: 56,
        shutterLag: 340, motionBlur: 34,
        stampEnabled: true, stampFont: 'dot', stampFormat: 'classic', stampColor: 'yellow', stampPos: 'bl', stampGlow: 45
      }
    },
    {
      id: 'proclean',
      name: 'Clean Pro Glass',
      desc: 'Pure Optical Reference • Pro Histogram & Peaking',
      settings: {
        mode: 'M', ev: 0.0, iso: 100, shutter: '1/125', wb: 'daylight', zoom: 1,
        flashMode: 'off', flashPower: 0, flashFalloff: 0, flashHarshness: 10, redEye: false,
        sensorType: 'ccd7', lumaGrain: 4, chromaNoise: 0, ccdSmear: 0, jpegQuality: 95,
        colorProfile: 'vivid', profileStrength: 22,
        lensSoftness: 0, cornerSmear: 5, chromaticAberration: 4, haloBloom: 8, vignette: 8,
        shutterLag: 0, motionBlur: 0,
        stampEnabled: false, stampFont: 'led', stampFormat: 'live', stampColor: 'amber', stampPos: 'br', stampGlow: 40
      }
    }
  ];

  const DIAL_CONFIGS = {
    mode: {
      title: 'CAMERA SHOOTING MODE',
      options: [
        { val: 'P', label: 'P • Program' },
        { val: 'M', label: 'M • Pro Manual' },
        { val: 'PARTY', label: 'SCN • Night Party' },
        { val: 'CCD', label: 'CCD • 2003 Auto' },
        { val: 'LO-FI', label: 'VGA • Early CMOS' }
      ]
    },
    ev: {
      title: 'EXPOSURE COMPENSATION (EV)',
      options: [-2.0, -1.7, -1.3, -1.0, -0.7, -0.3, 0.0, 0.3, 0.7, 1.0, 1.3, 1.7, 2.0].map(v => ({
        val: v,
        label: (v >= 0 ? '+' : '') + v.toFixed(1)
      }))
    },
    iso: {
      title: 'CCD / CMOS ISO SENSITIVITY',
      options: [50, 100, 200, 400, 800, 1600].map(v => ({ val: v, label: 'ISO ' + v }))
    },
    shutter: {
      title: 'SHUTTER SPEED (SEC)',
      options: ['1/2000', '1/1000', '1/500', '1/250', '1/125', '1/60', '1/40', '1/30', '1/20', '1/15', '1/8', '1/4'].map(v => ({
        val: v,
        label: v + 's'
      }))
    },
    wb: {
      title: 'WHITE BALANCE ENGINE',
      options: [
        { val: 'awb', label: 'AWB' },
        { val: 'daylight', label: '☀ 5500K' },
        { val: 'tungsten', label: '💡 3200K' },
        { val: 'fluorescent', label: '蛍光 4000K' },
        { val: 'flash', label: '⚡ 6200K' },
        { val: 'cloudy', label: '☁ 6500K' }
      ]
    }
  };

  const DEMO_SCENES = [
    { id: 0, name: "'04 HOUSE PARTY" },
    { id: 1, name: 'Y2K NEON TOKYO' },
    { id: 2, name: 'GOLDEN SKATEPARK' },
    { id: 3, name: 'MALL PHOTOBOOTH' }
  ];

  const state = {
    coverOpen: false,
    soundOn: true,
    peaking: false,
    zebra: false,
    osdVisible: true,
    tftGrid: true,
    histMode: 'rgb', // 'rgb' | 'luma'
    m3Seed: 'auto',
    currentHue: 205,
    targetHue: 205,

    // Camera vs Simulated Scene
    useLiveCamera: false,
    facingMode: 'environment',
    cameraStream: null,
    demoSceneIdx: 0,

    // Focus & AF Hunt
    focusX: 0.5,
    focusY: 0.46,
    afBlur: 0.0,
    isCapturing: false,
    flashBurstActive: 0.0,

    // Active Dial Scrubber
    openDial: null,
    activePresetId: 'cybershot03',
    activePresetName: "Cyber-Shot '03",

    // Photo Gallery
    photos: [],
    galleryIndex: 0,
    nextFileNum: 412,

    // Deep Customization Params (initialized from Cyber-Shot '03)
    params: { ...FACTORY_PRESETS[0].settings }
  };

  // Load persisted custom presets & photos metadata if available
  let userPresets = [];
  try {
    const savedPresets = localStorage.getItem('cam2000_user_presets_v1');
    if (savedPresets) userPresets = JSON.parse(savedPresets);
    const savedPhotos = localStorage.getItem('cam2000_photos_v1');
    if (savedPhotos) {
      state.photos = JSON.parse(savedPhotos);
      if (state.photos.length > 0) {
        state.nextFileNum = 412 + state.photos.length;
      }
    }
  } catch (_) {}

  /* =========================================================================
     2. HAPTICS & WEB AUDIO DIGICAM SOUND SYNTHESIZER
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

  function haptic(ms = 8) {
    try {
      if (window.AndroidBridge && typeof window.AndroidBridge.vibrate === 'function') {
        window.AndroidBridge.vibrate(ms);
        return;
      }
      if (navigator.vibrate) navigator.vibrate(ms);
    } catch (_) {}
  }

  function playTick() {
    haptic(5);
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1950, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.014);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.015);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.016);
  }

  function playStartupChime() {
    haptic(22);
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Metallic slide click + 2003 Cyber-Shot 3-note crystalline chime + flash whine
    const notes = [1046.5, 1318.5, 1975.5];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + 0.05 + i * 0.065);
      gain.gain.setValueAtTime(0.09, now + 0.05 + i * 0.065);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.34 + i * 0.065);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + 0.05 + i * 0.065);
      osc.stop(now + 0.36 + i * 0.065);
    });
    // Subtle high-frequency xenon capacitor charge whine
    const whine = ctx.createOscillator();
    const wGain = ctx.createGain();
    whine.type = 'sine';
    whine.frequency.setValueAtTime(4800, now + 0.15);
    whine.frequency.exponentialRampToValueAtTime(8400, now + 0.65);
    wGain.gain.setValueAtTime(0.012, now + 0.15);
    wGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.68);
    whine.connect(wGain).connect(ctx.destination);
    whine.start(now + 0.15);
    whine.stop(now + 0.7);
  }

  function playAfBeep() {
    haptic(10);
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    [0, 0.065].forEach(offset => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(3120, now + offset);
      gain.gain.setValueAtTime(0.045, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.042);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.045);
    });
  }

  function playShutterAndFlash(withFlash) {
    haptic(30);
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;

    // White noise burst for mechanical leaf shutter + xenon tube pop
    const bufSize = Math.floor(ctx.sampleRate * 0.09);
    const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      const env = Math.exp(-i / (ctx.sampleRate * (withFlash ? 0.018 : 0.01)));
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = withFlash ? 2400 : 1600;
    const nGain = ctx.createGain();
    nGain.gain.value = withFlash ? 0.35 : 0.22;
    noise.connect(filter).connect(nGain).connect(ctx.destination);
    noise.start(now);

    // Second leaf-close click
    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(920, now + 0.035);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.065);
    oGain.gain.setValueAtTime(0.14, now + 0.035);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(oGain).connect(ctx.destination);
    osc.start(now + 0.035);
    osc.stop(now + 0.072);
  }

  /* =========================================================================
     3. SYNTHETIC 2000s ANIMATED LIVE DEMO SCENE GENERATOR (60 FPS)
     ========================================================================= */
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = 960;
  srcCanvas.height = 720;
  const srcCtx = srcCanvas.getContext('2d', { willReadFrequently: true });

  function renderDemoScene(timeSec) {
    const w = srcCanvas.width;
    const h = srcCanvas.height;
    const g = srcCtx;
    const idx = state.demoSceneIdx;

    if (idx === 0) {
      // SCENE 0: 2004 NIGHT HOUSE PARTY (Warm string lights, dark moody room, foreground friend portrait w/ pupils for red-eye!)
      const bg = g.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#191124');
      bg.addColorStop(0.55, '#2b1628');
      bg.addColorStop(1, '#100b14');
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);

      // Background disco / neon bokeh orbs moving with music
      const bokehColors = ['#ff4d94', '#38bdf8', '#fbbf24', '#a855f7', '#fb7185', '#34d399'];
      for (let i = 0; i < 18; i++) {
        const bx = ((i * 137 + Math.sin(timeSec * 1.1 + i) * 55) % (w + 120)) - 60;
        const by = 80 + ((i * 79) % 340) + Math.cos(timeSec * 1.4 + i * 0.7) * 24;
        const br = 22 + (i % 4) * 16;
        const rad = g.createRadialGradient(bx, by, 2, bx, by, br);
        rad.addColorStop(0, '#ffffff');
        rad.addColorStop(0.28, bokehColors[i % bokehColors.length]);
        rad.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = rad;
        g.beginPath();
        g.arc(bx, by, br, 0, Math.PI * 2);
        g.fill();
      }

      // Warm tungsten fairy string lights across ceiling
      g.strokeStyle = 'rgba(255,200,140,0.22)';
      g.lineWidth = 2;
      g.beginPath();
      for (let x = 0; x <= w; x += 24) {
        const y = 78 + Math.sin(x * 0.012 + 0.5) * 32;
        if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
      for (let x = 40; x < w; x += 76) {
        const y = 78 + Math.sin(x * 0.012 + 0.5) * 32;
        const glow = g.createRadialGradient(x, y, 1, x, y, 26);
        glow.addColorStop(0, '#fffdf2');
        glow.addColorStop(0.3, '#ffb347');
        glow.addColorStop(1, 'rgba(255,140,20,0)');
        g.fillStyle = glow;
        g.beginPath();
        g.arc(x, y, 26, 0, Math.PI * 2);
        g.fill();
      }

      // Background dancing silhouettes
      g.fillStyle = '#140d1c';
      for (let s = 0; s < 3; s++) {
        const sx = 170 + s * 300 + Math.sin(timeSec * 2.2 + s) * 18;
        const sy = 430 + Math.abs(Math.sin(timeSec * 4.4 + s)) * 12;
        g.beginPath();
        g.arc(sx, sy - 95, 34, 0, Math.PI * 2);
        g.roundRect(sx - 48, sy - 58, 96, 210, 38);
        g.fill();
      }

      // Foreground Y2K Subject Portrait (reacts strongly to Xenon Flash & Red-Eye!)
      const swayX = Math.sin(timeSec * 1.6) * 14;
      const swayY = Math.cos(timeSec * 3.2) * 6;
      const cx = w * 0.5 + swayX;
      const cy = h * 0.52 + swayY;

      // Y2K Metallic Silver Track Jacket Shoulders
      const jacketGrad = g.createLinearGradient(cx - 190, cy + 95, cx + 190, h);
      jacketGrad.addColorStop(0, '#5c6b8a');
      jacketGrad.addColorStop(0.45, '#b8c7e0');
      jacketGrad.addColorStop(1, '#2c3548');
      g.fillStyle = jacketGrad;
      g.beginPath();
      g.moveTo(cx - 210, h);
      g.quadraticCurveTo(cx - 175, cy + 95, cx, cy + 102);
      g.quadraticCurveTo(cx + 175, cy + 95, cx + 210, h);
      g.closePath();
      g.fill();

      // Neck & Face with natural specular skin highlights (forehead/nose/cheeks)
      g.fillStyle = '#c99376';
      g.fillRect(cx - 34, cy + 55, 68, 65);

      const skinGrad = g.createRadialGradient(cx - 14, cy - 28, 12, cx, cy, 118);
      skinGrad.addColorStop(0, '#f5cbb1');
      skinGrad.addColorStop(0.55, '#dfa282');
      skinGrad.addColorStop(1, '#9e664c');
      g.fillStyle = skinGrad;
      g.beginPath();
      g.ellipse(cx, cy - 8, 92, 114, 0, 0, Math.PI * 2);
      g.fill();

      // Forehead & Nose Bridge Specular Sheen (blows out realistically under harsh flash!)
      const sheen = g.createRadialGradient(cx, cy - 48, 2, cx, cy - 48, 46);
      sheen.addColorStop(0, 'rgba(255,246,238,0.68)');
      sheen.addColorStop(1, 'rgba(255,246,238,0)');
      g.fillStyle = sheen;
      g.beginPath();
      g.ellipse(cx, cy - 48, 46, 26, 0, 0, Math.PI * 2);
      g.fill();

      // Spiky Y2K Dark Hair + Tinted Rim
      g.fillStyle = '#18141f';
      g.beginPath();
      g.arc(cx, cy - 34, 98, Math.PI * 0.92, Math.PI * 2.08);
      g.lineTo(cx + 88, cy - 95);
      g.lineTo(cx + 42, cy - 75);
      g.lineTo(cx, cy - 102);
      g.lineTo(cx - 46, cy - 74);
      g.lineTo(cx - 92, cy - 92);
      g.closePath();
      g.fill();

      // Eyes (Sclera, Iris, Dark Pupils at known portrait zone for Red-Eye shader!)
      [-34, 34].forEach(ox => {
        const ex = cx + ox;
        const ey = cy - 14;
        g.fillStyle = '#f3f5f8';
        g.beginPath();
        g.ellipse(ex, ey, 18, 10, 0, 0, Math.PI * 2);
        g.fill();

        g.fillStyle = '#473325';
        g.beginPath();
        g.arc(ex, ey, 8.5, 0, Math.PI * 2);
        g.fill();

        g.fillStyle = '#070709';
        g.beginPath();
        g.arc(ex, ey, 5.2, 0, Math.PI * 2);
        g.fill();

        // Xenon Catchlight
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.arc(ex - 2.5, ey - 2.5, 2.1, 0, Math.PI * 2);
        g.fill();
      });

      // Glossy 2000s Lips & Peace Sign Red Solo Cup Accent
      g.fillStyle = '#d16b74';
      g.beginPath();
      g.ellipse(cx, cy + 46, 24, 9, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.65)';
      g.fillRect(cx - 10, cy + 45, 20, 2.5);

      // Iconic Red Party Cup in foreground corner
      const cupX = cx + 148 + Math.sin(timeSec * 2.3) * 8;
      const cupY = h - 148;
      const cupG = g.createLinearGradient(cupX - 45, cupY, cupX + 45, cupY);
      cupG.addColorStop(0, '#991b1b');
      cupG.addColorStop(0.35, '#ef4444');
      cupG.addColorStop(1, '#7f1d1d');
      g.fillStyle = cupG;
      g.beginPath();
      g.moveTo(cupX - 46, cupY);
      g.lineTo(cupX + 46, cupY);
      g.lineTo(cupX + 34, h);
      g.lineTo(cupX - 34, h);
      g.closePath();
      g.fill();
      g.fillStyle = '#f8fafc';
      g.fillRect(cupX - 48, cupY - 7, 96, 9);

    } else if (idx === 1) {
      // SCENE 1: Y2K NEON TOKYO NIGHT STREET (High contrast neon signs, wet pavement, moving headlights -> amazing CA & CCD Smear!)
      const sky = g.createLinearGradient(0, 0, 0, h * 0.65);
      sky.addColorStop(0, '#050914');
      sky.addColorStop(1, '#102342');
      g.fillStyle = sky;
      g.fillRect(0, 0, w, h);

      // Perspective buildings
      g.fillStyle = '#090e1a';
      g.fillRect(0, 40, 240, h * 0.58);
      g.fillRect(w - 250, 20, 250, h * 0.6);

      // Glowing Vertical Neon Signs
      const signs = [
        { x: 48, y: 70, w: 68, h: 210, c: '#00f0ff', txt: 'CYBER' },
        { x: 135, y: 120, w: 58, h: 170, c: '#ff2a85', txt: '2004' },
        { x: w - 125, y: 60, w: 72, h: 230, c: '#ffe600', txt: 'MUSIC' },
        { x: w - 210, y: 140, w: 60, h: 165, c: '#38ff9c', txt: 'DVD' }
      ];
      signs.forEach((s, i) => {
        const pulse = 0.88 + 0.12 * Math.sin(timeSec * 4 + i * 2);
        g.save();
        g.globalAlpha = pulse;
        g.shadowColor = s.c;
        g.shadowBlur = 26;
        g.strokeStyle = s.c;
        g.lineWidth = 4;
        g.strokeRect(s.x, s.y, s.w, s.h);
        g.fillStyle = '#ffffff';
        g.font = '900 18px monospace';
        for (let ch = 0; ch < s.txt.length; ch++) {
          g.fillText(s.txt[ch], s.x + s.w * 0.34, s.y + 38 + ch * 36);
        }
        g.restore();
      });

      // Wet Asphalt Reflections
      const road = g.createLinearGradient(0, h * 0.6, 0, h);
      road.addColorStop(0, '#0d1526');
      road.addColorStop(1, '#05070d');
      g.fillStyle = road;
      g.fillRect(0, h * 0.6, w, h * 0.4);

      // Moving Car Headlights & Taillights (triggers CCD vertical smear + motion blur!)
      for (let c = 0; c < 5; c++) {
        const prog = ((timeSec * 0.28 + c * 0.21) % 1);
        const y = h * 0.6 + Math.pow(prog, 1.8) * (h * 0.38);
        const spread = 30 + prog * 230;
        const isHeadlight = c % 2 === 0;
        const lx = w * 0.5 + (isHeadlight ? -spread : spread * 0.75);
        const col = isHeadlight ? '#e8f7ff' : '#ff2e4c';
        const r = 8 + prog * 28;
        const lg = g.createRadialGradient(lx, y, 1, lx, y, r * 2.2);
        lg.addColorStop(0, '#ffffff');
        lg.addColorStop(0.35, col);
        lg.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = lg;
        g.beginPath();
        g.arc(lx, y, r * 2.2, 0, Math.PI * 2);
        g.fill();
      }

    } else if (idx === 2) {
      // SCENE 2: GOLDEN HOUR SKATEPARK (Bright sun disc for CCD vertical smear, vivid blue-amber sky, moving skater)
      const sky = g.createLinearGradient(0, 0, 0, h * 0.68);
      sky.addColorStop(0, '#164e9e');
      sky.addColorStop(0.55, '#4b83b8');
      sky.addColorStop(0.88, '#f59e42');
      sky.addColorStop(1, '#fde08d');
      g.fillStyle = sky;
      g.fillRect(0, 0, w, h);

      // Intense Low Sun Orb
      const sunX = w * 0.72;
      const sunY = h * 0.34;
      const sunG = g.createRadialGradient(sunX, sunY, 6, sunX, sunY, 130);
      sunG.addColorStop(0, '#ffffff');
      sunG.addColorStop(0.22, '#fff9db');
      sunG.addColorStop(0.55, 'rgba(255,190,70,0.45)');
      sunG.addColorStop(1, 'rgba(255,140,20,0)');
      g.fillStyle = sunG;
      g.beginPath();
      g.arc(sunX, sunY, 130, 0, Math.PI * 2);
      g.fill();

      // Concrete Quarter-Pipe Bowl
      const conc = g.createLinearGradient(0, h * 0.58, 0, h);
      conc.addColorStop(0, '#5a534f');
      conc.addColorStop(1, '#262322');
      g.fillStyle = conc;
      g.beginPath();
      g.moveTo(0, h * 0.48);
      g.quadraticCurveTo(w * 0.28, h * 0.68, w, h * 0.64);
      g.lineTo(w, h);
      g.lineTo(0, h);
      g.closePath();
      g.fill();

      // Moving Skater Silhouette mid-air
      const t = (timeSec * 0.75) % 1;
      const sx = w * (0.18 + t * 0.64);
      const sy = h * 0.56 - Math.sin(t * Math.PI) * 145;
      g.save();
      g.translate(sx, sy);
      g.rotate(-0.22 + Math.cos(t * Math.PI) * 0.35);
      g.fillStyle = '#121318';
      g.beginPath();
      g.arc(0, -58, 16, 0, Math.PI * 2);
      g.fillRect(-13, -40, 26, 46);
      g.fillRect(-22, 4, 14, 30);
      g.fillRect(8, 2, 14, 28);
      // Skateboard deck
      g.fillStyle = '#f97316';
      g.beginPath();
      g.roundRect(-42, 34, 84, 9, 5);
      g.fill();
      g.restore();

    } else {
      // SCENE 3: Y2K MALL PHOTOBOOTH (Blue metallic curtain, chrome balloons, close-up subject)
      const curtain = g.createLinearGradient(0, 0, w, 0);
      for (let i = 0; i <= 12; i++) {
        curtain.addColorStop(i / 12, i % 2 === 0 ? '#1d4ed8' : '#60a5fa');
      }
      g.fillStyle = curtain;
      g.fillRect(0, 0, w, h);

      // Chrome Y2K Star / Heart Balloons
      for (let b = 0; b < 4; b++) {
        const bx = 140 + b * 225 + Math.sin(timeSec * 1.5 + b) * 16;
        const by = 145 + Math.cos(timeSec * 1.8 + b) * 18;
        const cg = g.createRadialGradient(bx - 18, by - 20, 4, bx, by, 58);
        cg.addColorStop(0, '#ffffff');
        cg.addColorStop(0.4, b % 2 === 0 ? '#f472b6' : '#c084fc');
        cg.addColorStop(1, '#3b0764');
        g.fillStyle = cg;
        g.beginPath();
        g.arc(bx, by, 54, 0, Math.PI * 2);
        g.fill();
      }

      // Close-up Photobooth Portrait
      const cx = w * 0.5 + Math.sin(timeSec * 1.2) * 10;
      const cy = h * 0.56;
      g.fillStyle = '#f43f5e';
      g.beginPath();
      g.roundRect(cx - 175, cy + 95, 350, 240, 75);
      g.fill();

      g.fillStyle = '#e5aa8c';
      g.beginPath();
      g.ellipse(cx, cy - 10, 102, 124, 0, 0, Math.PI * 2);
      g.fill();

      // Eyes for Red-Eye testing
      [-38, 38].forEach(ox => {
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.ellipse(cx + ox, cy - 18, 20, 11, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#09090b';
        g.beginPath();
        g.arc(cx + ox, cy - 18, 6.2, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.arc(cx + ox - 3, cy - 21, 2.4, 0, Math.PI * 2);
        g.fill();
      });

      // Y2K Tinted Rimless Sunglasses propped on forehead
      g.fillStyle = 'rgba(251, 146, 60, 0.58)';
      g.strokeStyle = '#f8fafc';
      g.lineWidth = 2.5;
      [-42, 42].forEach(ox => {
        g.beginPath();
        g.ellipse(cx + ox, cy - 68, 34, 16, 0, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      });
    }
  }

  /* =========================================================================
     4. REAL-TIME WEBGL 2000s CCD/CMOS ISP SHADER PIPELINE
     ========================================================================= */
  const vfCanvas = document.getElementById('viewfinder-canvas');
  const videoEl = document.getElementById('camera-video');

  const VERT_SRC = `
    attribute vec2 aPos;
    varying vec2 vUv;
    void main() {
      vUv = aPos * 0.5 + 0.5;
      gl_Position = vec4(aPos, 0.0, 1.0);
    }
  `;

  const FRAG_SRC = `
    precision mediump float;
    varying vec2 vUv;

    uniform sampler2D uTex;
    uniform sampler2D uPrevTex;
    uniform vec2 uRes;
    uniform float uTime;
    uniform float uZoom;
    uniform float uMirror;

    // Sensor & Exposure
    uniform vec2 uPixelGrid;
    uniform float uExposure;
    uniform float uIsoGain;
    uniform vec2 uWbShift; // x = warm/cool, y = green/magenta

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

    // Grain & Motion
    uniform float uLumaGrain;
    uniform float uChromaNoise;
    uniform float uMotionBlur;

    // Color Profile (0=vivid,1=cyan,2=tungsten,3=lofi,4=sepia,5=bw)
    uniform int uProfile;
    uniform float uProfileStr;

    // Viewfinder-only Telemetry Overlays
    uniform float uPeaking;
    uniform float uZebra;
    uniform vec3 uM3Accent;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    vec3 sampleBase(vec2 uv) {
      vec2 u = clamp(uv, vec2(0.002), vec2(0.998));
      // Flip Y because HTML Canvas/Video top-left is (0,0)
      return texture2D(uTex, vec2(uMirror > 0.5 ? (1.0 - u.x) : u.x, 1.0 - u.y)).rgb;
    }

    void main() {
      // 1. Zoom & Vintage Sensor Pixel Grid Quantization
      vec2 centered = (vUv - 0.5) / max(uZoom, 1.0) + 0.5;
      vec2 qUv = floor(centered * uPixelGrid) / uPixelGrid;

      vec2 delta = qUv - 0.5;
      float r2 = dot(delta, delta);
      float rDist = sqrt(r2);

      // 2. Lateral Chromatic Aberration + Spatially-Varying Soft Lens
      float caShift = uCA * 0.032 * r2;
      vec2 uvR = qUv + delta * caShift;
      vec2 uvG = qUv;
      vec2 uvB = qUv - delta * caShift;

      float blurRad = (uSoftness * 0.0038 + uCornerSmear * 0.0068 * smoothstep(0.14, 0.72, rDist) + uAfBlur * 0.014);
      vec2 px = vec2(blurRad, blurRad * (uRes.x / uRes.y));

      vec3 cCenter = vec3(sampleBase(uvR).r, sampleBase(uvG).g, sampleBase(uvB).b);
      vec3 cBlur = cCenter * 0.36;
      cBlur += vec3(sampleBase(uvR + vec2(px.x, 0.0)).r, sampleBase(uvG + vec2(px.x, 0.0)).g, sampleBase(uvB + vec2(px.x, 0.0)).b) * 0.16;
      cBlur += vec3(sampleBase(uvR - vec2(px.x, 0.0)).r, sampleBase(uvG - vec2(px.x, 0.0)).g, sampleBase(uvB - vec2(px.x, 0.0)).b) * 0.16;
      cBlur += vec3(sampleBase(uvR + vec2(0.0, px.y)).r, sampleBase(uvG + vec2(0.0, px.y)).g, sampleBase(uvB + vec2(0.0, px.y)).b) * 0.16;
      cBlur += vec3(sampleBase(uvR - vec2(0.0, px.y)).r, sampleBase(uvG - vec2(0.0, px.y)).g, sampleBase(uvB - vec2(0.0, px.y)).b) * 0.16;

      // Early-2000s 3x3 Unsharp Ringing + Optical Softness mix
      vec3 col = mix(cCenter, cBlur, clamp(uSoftness * 0.75 + smoothstep(0.2, 0.75, rDist) * uCornerSmear + uAfBlur, 0.0, 1.0));
      vec3 ringDetail = cCenter - cBlur;
      col += ringDetail * (0.45 * (1.0 - uAfBlur));

      // 3. Purple Fringing / Highlight Haloing & Interline CCD Vertical Smear
      if (uHalo > 0.01) {
        vec2 hOff = vec2(0.0075, 0.0075 * (uRes.x / uRes.y));
        vec3 hSample = 0.25 * (
          sampleBase(qUv + hOff) + sampleBase(qUv - hOff) +
          sampleBase(qUv + vec2(hOff.x, -hOff.y)) + sampleBase(qUv + vec2(-hOff.x, hOff.y))
        );
        float hLuma = dot(hSample, vec3(0.299, 0.587, 0.114));
        float bloom = smoothstep(0.68, 0.98, hLuma) * uHalo;
        // Classic violet-magenta fringe + warm bloom
        col += bloom * vec3(0.52, 0.18, 0.72);
      }

      if (uSmear > 0.01) {
        float colStreak = 0.0;
        colStreak += max(0.0, dot(sampleBase(vec2(qUv.x, clamp(qUv.y - 0.14, 0.01, 0.99))), vec3(0.333)) - 0.84);
        colStreak += max(0.0, dot(sampleBase(vec2(qUv.x, clamp(qUv.y + 0.14, 0.01, 0.99))), vec3(0.333)) - 0.84);
        colStreak += max(0.0, dot(sampleBase(vec2(qUv.x, clamp(qUv.y - 0.28, 0.01, 0.99))), vec3(0.333)) - 0.86);
        colStreak += max(0.0, dot(sampleBase(vec2(qUv.x, clamp(qUv.y + 0.28, 0.01, 0.99))), vec3(0.333)) - 0.86);
        col += colStreak * uSmear * vec3(0.85, 0.78, 1.0) * 1.9;
      }

      // 4. Slow-Sync Motion Blur (blend decayed previous frame behind foreground)
      vec3 prevCol = texture2D(uPrevTex, vUv).rgb;

      // 5. Exposure, ISO & White Balance
      col *= uExposure;
      col.r *= (1.0 + uWbShift.x);
      col.b *= (1.0 - uWbShift.x);
      col.g *= (1.0 + uWbShift.y);

      // 6. Direct On-Camera Xenon Flash + Dark Moody Inverse-Square Falloff
      float subjectLuma = dot(col, vec3(0.299, 0.587, 0.114));
      float dFocus = distance(vUv, vec2(uFocusPt.x, 1.0 - uFocusPt.y));
      float flashCone = exp(-dFocus * dFocus * 3.1) * (0.45 + 0.55 * smoothstep(0.08, 0.58, subjectLuma));

      if (uFlashFalloff > 0.01) {
        float bgCrush = mix(1.0, 0.16, uFlashFalloff * (1.0 - flashCone));
        col *= bgCrush;
      }

      if (uFlashPower > 0.01) {
        // Cool-crisp 6200K Xenon foreground burst
        vec3 xenonTint = vec3(0.97, 0.99, 1.06);
        col *= (1.0 + uFlashPower * 1.55 * flashCone) * mix(vec3(1.0), xenonTint, uFlashPower * flashCone * 0.65);
      }

      // Blend motion trail more strongly in ambient background, keeping flash cone sharper!
      float trailMix = uMotionBlur * (1.0 - 0.68 * uFlashPower * flashCone);
      col = mix(col, prevCol, clamp(trailMix, 0.0, 0.9));

      // Specular Hard-Knee Highlight Blowout (2000s 8-stop CCD clipping)
      float lumaNow = dot(col, vec3(0.299, 0.587, 0.114));
      float knee = mix(0.95, 0.64, uFlashHarshness);
      float blow = smoothstep(knee, 1.06, lumaNow) * uFlashHarshness;
      col = mix(col, vec3(1.0), blow * 0.85);

      // Authentic 2000s On-Axis Red-Eye Retro-Reflection on dark circular pupils near center
      if (uRedEye > 0.5 && uFlashPower > 0.15) {
        float darkPupil = (1.0 - smoothstep(0.02, 0.14, subjectLuma)) * flashCone;
        float midFaceBand = smoothstep(0.25, 0.42, vUv.y) * (1.0 - smoothstep(0.58, 0.74, vUv.y));
        col = mix(col, vec3(0.92, 0.09, 0.12), darkPupil * midFaceBand * 0.72);
      }

      // 7. 2000s Color Profiles
      float Y = dot(col, vec3(0.299, 0.587, 0.114));
      vec3 prof = col;

      if (uProfile == 0) {
        // Vivid Early Digital (Cyber-Shot punchy S-curve + cobalt/carmine boost)
        prof = clamp((col - 0.5) * 1.24 + 0.5, 0.0, 1.0);
        prof = mix(vec3(Y), prof, 1.34);
        prof.b *= 1.06;
        prof.r *= 1.04;
      } else if (uProfile == 1) {
        // Cool Cyan Shadows (Canon IXUS / Elph)
        float sh = 1.0 - smoothstep(0.0, 0.52, Y);
        prof = mix(vec3(Y), col, 1.16);
        prof += sh * vec3(-0.06, 0.055, 0.11);
        prof = clamp((prof - 0.48) * 1.14 + 0.48, 0.0, 1.0);
      } else if (uProfile == 2) {
        // Warm Tungsten (Indoor House Party)
        prof.r *= 1.18;
        prof.g *= 1.03;
        prof.b *= 0.78;
        prof = clamp((prof - 0.5) * 1.12 + 0.5, 0.0, 1.0);
      } else if (uProfile == 3) {
        // Lo-Fi Y2K (Cross-processed green-yellow mids, magenta shadows, crushed blacks)
        float sh = 1.0 - smoothstep(0.0, 0.4, Y);
        prof = clamp((col - 0.52) * 1.32 + 0.48, 0.0, 1.0);
        prof += sh * vec3(0.08, -0.04, 0.07);
        prof.g *= 1.07;
      } else if (uProfile == 4) {
        // 2000s Digicam Menu Sepia
        prof = vec3(Y * 1.14, Y * 0.96, Y * 0.72);
      } else if (uProfile == 5) {
        // Gritty Digicam B&W
        float bw = clamp((Y - 0.48) * 1.32 + 0.48, 0.0, 1.0);
        prof = vec3(bw);
      }
      col = mix(col, clamp(prof, 0.0, 1.0), uProfileStr);

      // 8. Shadow Luma Grain & Coarse Early-Digital Chroma Blotch Noise
      float shadowMask = 0.28 + 0.72 * pow(1.0 - clamp(Y, 0.0, 1.0), 1.7);
      float isoMult = uIsoGain;

      if (uLumaGrain > 0.005) {
        float nLuma = hash12(floor(vUv * uRes) + fract(uTime * 17.3) * 100.0) - 0.5;
        col += nLuma * uLumaGrain * 0.26 * shadowMask * isoMult;
      }
      if (uChromaNoise > 0.005 && uProfile != 5) {
        // 3x3 quantized demosaic color blotches
        vec2 cBlock = floor(vUv * (uRes / 3.2)) + fract(uTime * 11.7) * 50.0;
        float cb = hash12(cBlock + 13.1) - 0.5;
        float cr = hash12(cBlock + 71.7) - 0.5;
        col.r += cr * uChromaNoise * 0.24 * shadowMask * isoMult;
        col.g -= (cb + cr) * uChromaNoise * 0.09 * shadowMask * isoMult;
        col.b += cb * uChromaNoise * 0.28 * shadowMask * isoMult;
      }

      // 9. Compact-Zoom Optical Vignette
      float vig = 1.0 - uVignette * 1.35 * r2;
      col *= clamp(vig, 0.15, 1.0);
      col = clamp(col, 0.0, 1.0);

      // 10. Viewfinder-Only Pro Overlays: Focus Peaking & 98% IRE Clipping Zebras
      if (uPeaking > 0.5) {
        vec2 eStep = 1.5 / uRes;
        float lR = dot(sampleBase(qUv + vec2(eStep.x, 0.0)), vec3(0.299, 0.587, 0.114));
        float lL = dot(sampleBase(qUv - vec2(eStep.x, 0.0)), vec3(0.299, 0.587, 0.114));
        float lU = dot(sampleBase(qUv + vec2(0.0, eStep.y)), vec3(0.299, 0.587, 0.114));
        float lD = dot(sampleBase(qUv - vec2(0.0, eStep.y)), vec3(0.299, 0.587, 0.114));
        float edge = abs(lR - lL) + abs(lU - lD);
        if (edge > 0.19) {
          col = mix(col, uM3Accent, 0.85);
        }
      }

      if (uZebra > 0.5) {
        float outLuma = max(max(col.r, col.g), col.b);
        if (outLuma > 0.97) {
          float stripe = mod(gl_FragCoord.x + gl_FragCoord.y + uTime * 28.0, 10.0);
          if (stripe < 4.5) {
            col = vec3(0.08, 0.08, 0.08);
          }
        }
      }

      gl_FragColor = vec4(col, 1.0);
    }
  `;

  let gl = null;
  let glProg = null;
  let glLocs = {};
  let srcTex = null;
  let fboA = null, texA = null;
  let fboB = null, texB = null;
  let pingPong = 0;

  function initWebGL() {
    gl = vfCanvas.getContext('webgl', { preserveDrawingBuffer: true, antialias: false });
    if (!gl) return false;

    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        console.error('Shader error:', gl.getShaderInfoLog(sh));
        return null;
      }
      return sh;
    };

    const vs = compile(gl.VERTEX_SHADER, VERT_SRC);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) {
      gl = null;
      return false;
    }

    glProg = gl.createProgram();
    gl.attachShader(glProg, vs);
    gl.attachShader(glProg, fs);
    gl.linkProgram(glProg);
    if (!gl.getProgramParameter(glProg, gl.LINK_STATUS)) {
      gl = null;
      return false;
    }
    gl.useProgram(glProg);

    const quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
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

    const uniforms = [
      'uTex', 'uPrevTex', 'uRes', 'uTime', 'uZoom', 'uMirror',
      'uPixelGrid', 'uExposure', 'uIsoGain', 'uWbShift',
      'uFocusPt', 'uFlashPower', 'uFlashFalloff', 'uFlashHarshness', 'uRedEye',
      'uSoftness', 'uCornerSmear', 'uCA', 'uHalo', 'uSmear', 'uVignette', 'uAfBlur',
      'uLumaGrain', 'uChromaNoise', 'uMotionBlur',
      'uProfile', 'uProfileStr', 'uPeaking', 'uZebra', 'uM3Accent'
    ];
    uniforms.forEach(u => { glLocs[u] = gl.getUniformLocation(glProg, u); });
    return true;
  }

  const hasWebGL = initWebGL();
  const fallbackCtx = hasWebGL ? null : vfCanvas.getContext('2d');

  function parseShutterFactor(shStr) {
    // Normalize around 1/40s baseline so manual shutter visibly shifts exposure
    const parts = String(shStr).split('/');
    const sec = parts.length === 2 ? (parseFloat(parts[0]) / parseFloat(parts[1])) : parseFloat(shStr);
    if (!sec || isNaN(sec)) return 1.0;
    if (state.params.mode !== 'M') return 1.0;
    const ratio = sec / (1 / 40);
    return Math.pow(Math.max(0.15, Math.min(4.0, ratio)), 0.38);
  }

  function getSensorGrid(sensorType) {
    switch (sensorType) {
      case 'vga': return [320, 240];
      case 'ccd2': return [560, 420];
      case 'ccd4': return [760, 570];
      case 'ccd7': return [960, 720];
      default: return [760, 570];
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

  function getProfileIndex(prof) {
    return ['vivid', 'cyan', 'tungsten', 'lofi', 'sepia', 'bw'].indexOf(prof);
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

  function renderFrameISP(timeSec, isPhotoCapture = false) {
    const p = state.params;
    const sourceElem = (state.useLiveCamera && videoEl.readyState >= 2) ? videoEl : srcCanvas;
    if (sourceElem === srcCanvas) {
      renderDemoScene(timeSec);
    }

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
    const isoNorm = p.iso / 200;
    const isoExp = state.params.mode === 'M' ? Math.pow(isoNorm, 0.32) : 1.0;
    const shExp = parseShutterFactor(p.shutter);
    const wb = getWbShift(p.wb);

    const flashActive = p.flashMode !== 'off';
    // On live viewfinder show subtle modeling preview (55% of flash recipe), and on capture fire 100% full Xenon!
    const flashScale = flashActive ? (isPhotoCapture ? 1.0 : 0.68) : 0.0;

    gl.uniform2f(glLocs.uRes, vfCanvas.width, vfCanvas.height);
    gl.uniform1f(glLocs.uTime, timeSec);
    gl.uniform1f(glLocs.uZoom, p.zoom);
    gl.uniform1f(glLocs.uMirror, (state.useLiveCamera && state.facingMode === 'user') ? 1.0 : 0.0);

    gl.uniform2f(glLocs.uPixelGrid, grid[0], grid[1]);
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
    gl.uniform1f(glLocs.uAfBlur, isPhotoCapture ? 0.0 : state.afBlur);

    gl.uniform1f(glLocs.uLumaGrain, p.lumaGrain / 100);
    gl.uniform1f(glLocs.uChromaNoise, p.chromaNoise / 100);
    gl.uniform1f(glLocs.uMotionBlur, (p.motionBlur / 100) * (p.flashMode === 'slow' ? 1.18 : 1.0));

    gl.uniform1i(glLocs.uProfile, Math.max(0, getProfileIndex(p.colorProfile)));
    gl.uniform1f(glLocs.uProfileStr, p.profileStrength / 100);

    const accentRgb = hslToRgb01(state.currentHue, 0.9, 0.65);
    gl.uniform3f(glLocs.uM3Accent, accentRgb[0], accentRgb[1], accentRgb[2]);

    // First render clean pass into nextFbo for temporal trail history (no zebras/peaking!)
    gl.uniform1f(glLocs.uPeaking, 0.0);
    gl.uniform1f(glLocs.uZebra, 0.0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, nextFbo);
    gl.viewport(0, 0, vfCanvas.width, vfCanvas.height);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    // Then render to screen (with optional Peaking & Zebras unless capturing photo!)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, vfCanvas.width, vfCanvas.height);
    gl.uniform1f(glLocs.uPeaking, (!isPhotoCapture && state.peaking) ? 1.0 : 0.0);
    gl.uniform1f(glLocs.uZebra, (!isPhotoCapture && state.zebra) ? 1.0 : 0.0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    if (!isPhotoCapture) {
      pingPong = 1 - pingPong;
    }
  }

  /* =========================================================================
     5. LIVE RGB + LUMA HISTOGRAM & MATERIAL YOU DYNAMIC COLOR EXTRACTION
     ========================================================================= */
  const histCanvas = document.getElementById('histogram-canvas');
  const histCtx = histCanvas.getContext('2d');
  const sampleCanvas = document.createElement('canvas');
  sampleCanvas.width = 48;
  sampleCanvas.height = 36;
  const sampleCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });

  const binsR = new Uint16Array(32);
  const binsG = new Uint16Array(32);
  const binsB = new Uint16Array(32);
  const binsY = new Uint16Array(32);

  let lastTelemetryMs = 0;

  function updateHistogramAndM3(nowMs) {
    if (nowMs - lastTelemetryMs < 110) return;
    lastTelemetryMs = nowMs;

    sampleCtx.drawImage(vfCanvas, 0, 0, 48, 36);
    const img = sampleCtx.getImageData(0, 0, 48, 36).data;

    binsR.fill(0); binsG.fill(0); binsB.fill(0); binsY.fill(0);
    let clippedCount = 0;
    const totalPx = 48 * 36;

    // Accumulate weighted chromatic vector for Material You Dynamic Palette
    let sumCos = 0, sumSin = 0, weightTotal = 0;

    for (let i = 0; i < img.length; i += 4) {
      const r = img[i], g = img[i + 1], b = img[i + 2];
      const y = (r * 77 + g * 150 + b * 29) >> 8;

      binsR[r >> 3]++;
      binsG[g >> 3]++;
      binsB[b >> 3]++;
      binsY[y >> 3]++;

      if (r > 248 || g > 248 || b > 248) clippedCount++;

      // Chroma extraction for Material You
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const delta = maxC - minC;
      if (delta > 28 && maxC > 40 && minC < 235) {
        let hue = 0;
        if (maxC === r) hue = ((g - b) / delta) % 6;
        else if (maxC === g) hue = (b - r) / delta + 2;
        else hue = (r - g) / delta + 4;
        hue *= 60;
        if (hue < 0) hue += 360;
        const rad = (hue * Math.PI) / 180;
        const w = delta / 255;
        sumCos += Math.cos(rad) * w;
        sumSin += Math.sin(rad) * w;
        weightTotal += w;
      }
    }

    // Update Clipping Readout
    const clipPct = Math.round((clippedCount / totalPx) * 100);
    const clipEl = document.getElementById('clip-warn');
    clipEl.textContent = clipPct + '%';
    clipEl.className = clipPct >= 8 ? 'clip-hot' : 'clip-ok';

    // Draw Live Histogram
    const hw = histCanvas.width;
    const hh = histCanvas.height;
    histCtx.clearRect(0, 0, hw, hh);

    let maxVal = 1;
    for (let b = 1; b < 31; b++) {
      maxVal = Math.max(maxVal, binsR[b], binsG[b], binsB[b], binsY[b]);
    }

    const drawCurve = (bins, stroke, fill) => {
      histCtx.beginPath();
      histCtx.moveTo(0, hh);
      for (let i = 0; i < 32; i++) {
        const x = (i / 31) * hw;
        const norm = Math.min(1, bins[i] / (maxVal * 0.88));
        histCtx.lineTo(x, hh - norm * (hh - 3));
      }
      histCtx.lineTo(hw, hh);
      histCtx.closePath();
      histCtx.fillStyle = fill;
      histCtx.fill();
      histCtx.strokeStyle = stroke;
      histCtx.lineWidth = 1.2;
      histCtx.stroke();
    };

    if (state.histMode === 'rgb') {
      drawCurve(binsR, 'rgba(255,95,95,0.9)', 'rgba(255,80,80,0.22)');
      drawCurve(binsG, 'rgba(95,245,145,0.9)', 'rgba(80,240,130,0.20)');
      drawCurve(binsB, 'rgba(95,175,255,0.95)', 'rgba(80,165,255,0.24)');
    } else {
      drawCurve(binsY, 'rgba(255,255,255,0.95)', 'rgba(255,255,255,0.28)');
    }

    // Update Material You Dynamic Hue
    if (state.m3Seed === 'auto' && weightTotal > 1.5) {
      let extractedHue = (Math.atan2(sumSin, sumCos) * 180) / Math.PI;
      if (extractedHue < 0) extractedHue += 360;
      state.targetHue = extractedHue;
    } else if (state.m3Seed !== 'auto') {
      state.targetHue = parseFloat(state.m3Seed);
    }

    // Smooth circular hue interpolation
    let diff = ((state.targetHue - state.currentHue + 540) % 360) - 180;
    state.currentHue = (state.currentHue + diff * 0.14 + 360) % 360;
    document.documentElement.style.setProperty('--m3-hue', state.currentHue.toFixed(1));
  }

  /* =========================================================================
     6. QUARTZ 7-SEGMENT & DOT-MATRIX DATE STAMP ENGINE + JPEG CAPTURE
     ========================================================================= */
  const SEG_MAP = {
    '0': [1,1,1,1,1,1,0],
    '1': [0,1,1,0,0,0,0],
    '2': [1,1,0,1,1,0,1],
    '3': [1,1,1,1,0,0,1],
    '4': [0,1,1,0,0,1,1],
    '5': [1,0,1,1,0,1,1],
    '6': [1,0,1,1,1,1,1],
    '7': [1,1,1,0,0,0,0],
    '8': [1,1,1,1,1,1,1],
    '9': [1,1,1,1,0,1,1]
  };

  function getStampText() {
    const now = new Date();
    const pad = n => String(n).padStart(2, '0');
    const mm = pad(now.getMonth() + 1);
    const dd = pad(now.getDate());
    const hh = pad(now.getHours());
    const min = pad(now.getMinutes());

    switch (state.params.stampFormat) {
      case 'classic': return `'04 ${mm} ${dd}`;
      case 'dots': return `2004.${mm}.${dd}`;
      case 'datetime': return `${mm}/${dd}/04 ${hh}:${min}`;
      case 'live': return `'${String(now.getFullYear()).slice(-2)} ${mm} ${dd}`;
      default: return `'04 ${mm} ${dd}`;
    }
  }

  function getStampColors(colorKey) {
    switch (colorKey) {
      case 'yellow': return { core: '#fff7a8', body: '#ffe03b', glow: '#ffaa00' };
      case 'red': return { core: '#ffc4bd', body: '#ff453a', glow: '#d90429' };
      case 'cream': return { core: '#ffffff', body: '#ffefc2', glow: '#ff9e2c' };
      default: return { core: '#ffe6b3', body: '#ff941a', glow: '#ff3c00' }; // Classic Amber
    }
  }

  function draw7SegChar(ctx, ch, x, y, w, h) {
    if (ch === ' ') return w * 0.55;
    const t = Math.max(2.2, w * 0.19);
    if (ch === "'") {
      ctx.fillRect(x + w * 0.35, y, t, h * 0.34);
      return w * 0.62;
    }
    if (ch === '.') {
      ctx.fillRect(x + w * 0.25, y + h - t * 1.2, t * 1.2, t * 1.2);
      return w * 0.55;
    }
    if (ch === ':') {
      ctx.fillRect(x + w * 0.25, y + h * 0.28, t * 1.1, t * 1.1);
      ctx.fillRect(x + w * 0.25, y + h * 0.68, t * 1.1, t * 1.1);
      return w * 0.55;
    }
    if (ch === '/') {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x + w * 0.72, y + t * 0.5);
      ctx.lineTo(x + w * 0.12, y + h - t * 0.5);
      ctx.lineWidth = t;
      ctx.strokeStyle = ctx.fillStyle;
      ctx.stroke();
      ctx.restore();
      return w * 0.85;
    }

    const segs = SEG_MAP[ch];
    if (!segs) return w * 0.7;

    const half = h / 2;
    const pad = t * 0.35;
    // a: top, b: top-right, c: bottom-right, d: bottom, e: bottom-left, f: top-left, g: middle
    if (segs[0]) ctx.fillRect(x + pad, y, w - pad * 2, t);
    if (segs[1]) ctx.fillRect(x + w - t, y + pad, t, half - pad * 1.5);
    if (segs[2]) ctx.fillRect(x + w - t, y + half + pad * 0.5, t, half - pad * 1.5);
    if (segs[3]) ctx.fillRect(x + pad, y + h - t, w - pad * 2, t);
    if (segs[4]) ctx.fillRect(x, y + half + pad * 0.5, t, half - pad * 1.5);
    if (segs[5]) ctx.fillRect(x, y + pad, t, half - pad * 1.5);
    if (segs[6]) ctx.fillRect(x + pad, y + half - t * 0.5, w - pad * 2, t);

    return w + t * 1.45;
  }

  function burnQuartzStamp(ctx, canvasW, canvasH) {
    const p = state.params;
    if (!p.stampEnabled) return;

    const str = getStampText();
    const colors = getStampColors(p.stampColor);
    const glowAmt = p.stampGlow / 100;

    const marginX = Math.round(canvasW * 0.055);
    const marginY = Math.round(canvasH * 0.062);
    const charH = Math.round(canvasH * 0.044);
    const charW = Math.round(charH * 0.56);

    // Measure string width
    let totalW = 0;
    if (p.stampFont === 'led') {
      for (const ch of str) {
        totalW += ("'.:/ ".includes(ch) ? charW * 0.62 : charW + charW * 0.27);
      }
    } else {
      ctx.font = `800 ${charH}px "SF Mono", "Courier New", monospace`;
      totalW = ctx.measureText(str).width;
    }

    let startX = canvasW - marginX - totalW;
    let startY = canvasH - marginY - charH;
    if (p.stampPos === 'bl' || p.stampPos === 'tl') startX = marginX;
    if (p.stampPos === 'tl' || p.stampPos === 'tr') startY = marginY;

    const renderPass = (fill, blurPx) => {
      ctx.save();
      ctx.fillStyle = fill;
      ctx.shadowColor = colors.glow;
      ctx.shadowBlur = blurPx;
      if (p.stampFont === 'led') {
        // Slight italic quartz lean
        ctx.transform(1, 0, -0.09, 1, startX, startY);
        let cx = 0;
        for (const ch of str) {
          cx += draw7SegChar(ctx, ch, cx, 0, charW, charH);
        }
      } else {
        ctx.font = `800 ${charH}px "SF Mono", "Courier New", monospace`;
        ctx.textBaseline = 'top';
        ctx.fillText(str, startX, startY);
      }
      ctx.restore();
    };

    // Pass 1: Outer Red-Orange Emulsion Halation
    if (glowAmt > 0.05) {
      renderPass(colors.glow, 22 * glowAmt);
    }
    // Pass 2: Main Saturated LED Body
    renderPass(colors.body, 8 * glowAmt);
    // Pass 3: Hot Incandescent Core
    ctx.save();
    ctx.globalAlpha = 0.55;
    renderPass(colors.core, 0);
    ctx.restore();
  }

  /* =========================================================================
     7. HARDWARE CAMERA ACCESS + TORCH + PHOTO CAPTURE WORKFLOW
     ========================================================================= */
  async function startLiveCamera(facing = state.facingMode) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showToast('Live camera unavailable — using 2000s Scene Simulator');
      state.useLiveCamera = false;
      syncHudLabels();
      return;
    }
    try {
      if (state.cameraStream) {
        state.cameraStream.getTracks().forEach(t => t.stop());
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facing },
          width: { ideal: 1280 },
          height: { ideal: 960 }
        },
        audio: false
      });
      state.cameraStream = stream;
      state.facingMode = facing;
      videoEl.srcObject = stream;
      await videoEl.play();
      state.useLiveCamera = true;
      showToast(facing === 'user' ? 'Front Camera Active' : 'Rear Camera Active');
    } catch (err) {
      state.useLiveCamera = false;
      showToast('Using Live 2000s Scene Simulator');
    }
    syncHudLabels();
  }

  function stopLiveCamera() {
    if (state.cameraStream) {
      state.cameraStream.getTracks().forEach(t => t.stop());
      state.cameraStream = null;
    }
    state.useLiveCamera = false;
    syncHudLabels();
  }

  async function setHardwareTorch(on) {
    if (!state.cameraStream) return;
    const track = state.cameraStream.getVideoTracks()[0];
    if (!track || !track.getCapabilities) return;
    try {
      const caps = track.getCapabilities();
      if (caps && caps.torch) {
        await track.applyConstraints({ advanced: [{ torch: !!on }] });
      }
    } catch (_) {}
  }

  async function capturePhoto() {
    if (state.isCapturing || !state.coverOpen) return;
    state.isCapturing = true;

    const p = state.params;
    const reticle = document.getElementById('af-reticle');
    const afTag = document.getElementById('af-status-tag');
    const afLed = document.getElementById('af-led');

    // Step 1: Simulate 2000s Contrast-AF Hunting & Shutter Lag
    if (p.shutterLag > 0) {
      reticle.classList.remove('locked');
      reticle.classList.add('hunting');
      afLed.classList.add('charging');
      afTag.textContent = 'AF...';

      const steps = 6;
      const stepMs = p.shutterLag / steps;
      for (let i = 0; i < steps; i++) {
        // Focal rack out then lock sharp!
        state.afBlur = i < 3 ? (i + 1) * 0.28 : Math.max(0, (steps - 1 - i) * 0.22);
        await new Promise(r => setTimeout(r, stepMs));
      }
      state.afBlur = 0;
    }

    // AF Lock Green + Double Piezo Beep
    reticle.classList.remove('hunting');
    reticle.classList.add('locked');
    afLed.classList.remove('charging');
    afTag.textContent = 'LOCK';
    playAfBeep();

    const flashActive = p.flashMode !== 'off';
    if (flashActive) {
      await setHardwareTorch(true);
    }

    // Step 2: Xenon Flash Burst + Mechanical Leaf Shutter
    const burstEl = document.getElementById('xenon-flash-burst');
    if (flashActive) {
      burstEl.classList.add('firing');
    }
    playShutterAndFlash(flashActive);

    // Render clean high-res ISP frame (without peaking/zebras, with 100% Xenon flash!)
    const captureSec = performance.now() / 1000;
    renderFrameISP(captureSec, true);

    // Copy to export canvas, burn Quartz Date Stamp BEFORE JPEG DCT quantization!
    const outCanvas = document.createElement('canvas');
    outCanvas.width = 1280;
    outCanvas.height = 960;
    const outCtx = outCanvas.getContext('2d');
    outCtx.imageSmoothingEnabled = p.sensorType !== 'vga';
    outCtx.drawImage(vfCanvas, 0, 0, outCanvas.width, outCanvas.height);

    burnQuartzStamp(outCtx, outCanvas.width, outCanvas.height);

    const jpegQual = Math.max(0.2, Math.min(0.96, p.jpegQuality / 100));
    const dataUrl = outCanvas.toDataURL('image/jpeg', jpegQual);

    if (flashActive) {
      setTimeout(() => burstEl.classList.remove('firing'), 95);
      await setHardwareTorch(false);
    }

    setTimeout(() => {
      reticle.classList.remove('locked');
      afTag.textContent = 'AF';
    }, 520);

    // Save to SD Card Gallery
    const fileName = `DSC00${state.nextFileNum++}.JPG`;
    const approxKb = Math.round((dataUrl.length * 0.75) / 1024);
    const sensorLabels = {
      vga: '0.3MP CMOS', ccd2: '2.1MP CCD', ccd4: '4.0MP CCD', ccd7: '7.1MP CCD'
    };
    const meta = `${fileName} • ${sensorLabels[p.sensorType]} • f/2.8 • ${p.shutter}s • ISO${p.iso} • ${flashActive ? '⚡FLASH' : 'NO FLASH'} • ${approxKb}KB`;

    const photoEntry = { fileName, dataUrl, meta, timestamp: Date.now() };
    state.photos.unshift(photoEntry);
    if (state.photos.length > 24) state.photos.pop(); // Keep localStorage tidy

    try {
      localStorage.setItem('cam2000_photos_v1', JSON.stringify(state.photos.slice(0, 8)));
    } catch (_) {}

    updateGalleryBadge();
    showToast(`Saved ${fileName} (${approxKb} KB)`);
    state.isCapturing = false;
  }

  function savePhotoToDevice(photo) {
    if (!photo) return;
    const base64 = photo.dataUrl.split(',')[1] || '';

    // 1. Native Android MediaStore Bridge -> saves directly to DCIM/2000sCam in Android Gallery!
    if (window.AndroidBridge && typeof window.AndroidBridge.savePhoto === 'function') {
      try {
        const ok = window.AndroidBridge.savePhoto(photo.fileName, base64);
        if (ok) {
          showToast(`Saved to Gallery: DCIM/2000sCam/${photo.fileName}`);
          if (typeof window.AndroidBridge.toast === 'function') {
            window.AndroidBridge.toast(`Saved ${photo.fileName} to Gallery`);
          }
          return;
        }
      } catch (_) {}
    }

    // 2. Standard Web / Mobile Browser File Download
    const a = document.createElement('a');
    a.href = photo.dataUrl;
    a.download = photo.fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast(`Downloaded ${photo.fileName}`);
  }

  /* =========================================================================
     8. UI BINDINGS, LIQUID GLASS SPECULAR TRACKING & PRESET MANAGEMENT
     ========================================================================= */
  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById('app-toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 2100);
  }

  function syncHudLabels() {
    const p = state.params;
    document.getElementById('flash-label').textContent = p.flashMode.toUpperCase();
    document.getElementById('btn-flash-cycle').classList.toggle('active-tint', p.flashMode !== 'off');
    document.getElementById('btn-peaking').classList.toggle('active-tint', state.peaking);
    document.getElementById('btn-zebra').classList.toggle('active-tint', state.zebra);
    document.getElementById('sound-icon').textContent = state.soundOn ? '🔊' : '🔇';

    document.getElementById('val-mode').textContent = p.mode;
    document.getElementById('val-ev').textContent = (p.ev >= 0 ? '+' : '') + p.ev.toFixed(1);
    document.getElementById('val-iso').textContent = p.iso;
    document.getElementById('val-shutter').textContent = p.shutter;
    document.getElementById('val-wb').textContent = p.wb.toUpperCase().slice(0, 4);

    // Retro OSD Readouts
    document.getElementById('osd-mode-badge').textContent = p.mode;
    const mpMap = { vga: 'VGA BASIC', ccd2: '2.1M STD', ccd4: '4.0M FINE', ccd7: '7.1M SUPER' };
    document.getElementById('osd-sensor-badge').textContent = mpMap[p.sensorType] || '4.0M FINE';
    document.getElementById('osd-iso-readout').textContent = `ISO${p.iso}`;
    document.getElementById('osd-shutter-readout').textContent = p.shutter;
    document.getElementById('osd-scene-tag').textContent = state.useLiveCamera
      ? (state.facingMode === 'user' ? 'FRONT CAM' : 'LIVE CAM')
      : DEMO_SCENES[state.demoSceneIdx].name;

    document.getElementById('source-label').textContent = state.useLiveCamera
      ? '📷 LIVE CAM'
      : `🎬 ${DEMO_SCENES[state.demoSceneIdx].name}`;

    document.getElementById('active-preset-name').textContent = state.activePresetName;

    // Date Stamp Live Preview on Viewfinder
    const stampEl = document.getElementById('vf-date-preview');
    stampEl.classList.toggle('hidden', !p.stampEnabled);
    stampEl.textContent = getStampText();
    stampEl.className = `vf-date-stamp pos-${p.stampPos} style-${p.stampFont} color-${p.stampColor}` + (p.stampEnabled ? '' : ' hidden');

    // TFT LCD Grid
    document.getElementById('tft-lcd-grid').classList.toggle('off', !state.tftGrid);
    document.getElementById('retro-osd').classList.toggle('osd-hidden', !state.osdVisible);

    // Zoom Buttons
    document.querySelectorAll('.zoom-btn').forEach(btn => {
      btn.classList.toggle('active', parseFloat(btn.dataset.zoom) === p.zoom);
    });

    // Sync Drawer Sliders & Chips
    const sliderUnits = {
      flashPower: '%', flashFalloff: '%', flashHarshness: '%',
      lumaGrain: '%', chromaNoise: '%', ccdSmear: '%', jpegQuality: '%',
      profileStrength: '%', lensSoftness: '%', cornerSmear: '%',
      chromaticAberration: '%', haloBloom: '%', vignette: '%',
      shutterLag: 'ms', motionBlur: '%', stampGlow: '%'
    };
    Object.keys(sliderUnits).forEach(key => {
      const inp = document.getElementById('ctrl-' + key);
      const out = document.getElementById('out-' + key);
      if (inp && p[key] !== undefined) inp.value = p[key];
      if (out && p[key] !== undefined) out.textContent = p[key] + sliderUnits[key];
    });

    document.getElementById('ctrl-redEye').checked = !!p.redEye;
    document.getElementById('ctrl-stampEnabled').checked = !!p.stampEnabled;
    document.getElementById('ctrl-tftGrid').checked = !!state.tftGrid;

    const syncChips = (containerId, activeVal) => {
      document.querySelectorAll(`#${containerId} .m3-chip`).forEach(ch => {
        ch.classList.toggle('active', ch.dataset.val === String(activeVal));
      });
    };
    syncChips('chips-flash-mode', p.flashMode);
    syncChips('chips-sensor-type', p.sensorType);
    syncChips('chips-color-profile', p.colorProfile);
    syncChips('chips-m3-seed', state.m3Seed);
    syncChips('chips-stamp-font', p.stampFont);
    syncChips('chips-stamp-format', p.stampFormat);
    syncChips('chips-stamp-color', p.stampColor);
    syncChips('chips-stamp-pos', p.stampPos);
  }

  function updateGalleryBadge() {
    const remaining = Math.max(0, 48 - state.photos.length);
    document.getElementById('sd-counter').textContent = String(remaining).padStart(3, '0');
    document.getElementById('gallery-count-badge').textContent = state.photos.length;
    const thumb = document.getElementById('last-photo-thumb');
    const emptyIcon = document.getElementById('gallery-empty-icon');
    if (state.photos.length > 0) {
      thumb.src = state.photos[0].dataUrl;
      thumb.classList.remove('hidden');
      emptyIcon.classList.add('hidden');
    } else {
      thumb.classList.add('hidden');
      emptyIcon.classList.remove('hidden');
    }
  }

  function applyPreset(preset) {
    state.params = { ...preset.settings };
    state.activePresetId = preset.id;
    state.activePresetName = preset.name;
    playTick();
    renderPresetsGrid();
    syncHudLabels();
    showToast(`Preset: ${preset.name}`);
  }

  function renderPresetsGrid() {
    const grid = document.getElementById('factory-preset-grid');
    grid.innerHTML = '';
    FACTORY_PRESETS.forEach(pr => {
      const btn = document.createElement('button');
      btn.className = 'preset-card' + (state.activePresetId === pr.id ? ' active' : '');
      btn.innerHTML = `<strong>${pr.name}</strong><small>${pr.desc}</small>`;
      btn.addEventListener('click', () => applyPreset(pr));
      grid.appendChild(btn);
    });

    const uList = document.getElementById('user-preset-list');
    uList.innerHTML = '';
    userPresets.forEach((up, idx) => {
      const pill = document.createElement('div');
      pill.className = 'user-preset-pill';
      const label = document.createElement('span');
      label.textContent = up.name;
      label.addEventListener('click', () => applyPreset(up));
      const del = document.createElement('span');
      del.className = 'del-preset';
      del.textContent = '×';
      del.title = 'Delete preset';
      del.addEventListener('click', e => {
        e.stopPropagation();
        userPresets.splice(idx, 1);
        try { localStorage.setItem('cam2000_user_presets_v1', JSON.stringify(userPresets)); } catch (_) {}
        renderPresetsGrid();
      });
      pill.appendChild(label);
      pill.appendChild(del);
      uList.appendChild(pill);
    });
  }

  function openGallery(index = 0) {
    state.galleryIndex = Math.max(0, Math.min(state.photos.length - 1, index));
    document.getElementById('gallery-modal').classList.remove('hidden');
    renderGalleryView();
  }

  function renderGalleryView() {
    const empty = document.getElementById('gallery-empty-state');
    const viewer = document.getElementById('gallery-viewer');
    const titleEl = document.getElementById('gallery-file-title');

    if (state.photos.length === 0) {
      empty.classList.remove('hidden');
      viewer.classList.add('hidden');
      titleEl.textContent = '000 / 000';
      return;
    }

    empty.classList.add('hidden');
    viewer.classList.remove('hidden');
    const cur = state.photos[state.galleryIndex];
    titleEl.textContent = `${cur.fileName} (${state.galleryIndex + 1}/${state.photos.length})`;
    document.getElementById('gallery-main-img').src = cur.dataUrl;
    document.getElementById('gallery-exif-bar').textContent = cur.meta;

    const strip = document.getElementById('gallery-filmstrip');
    strip.innerHTML = '';
    state.photos.forEach((ph, i) => {
      const im = document.createElement('img');
      im.src = ph.dataUrl;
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
    const optsWrap = document.getElementById('scrubber-options');
    optsWrap.innerHTML = '';

    const updateValueBadge = () => {
      const cur = state.params[dialKey];
      const found = cfg.options.find(o => String(o.val) === String(cur));
      document.getElementById('scrubber-value').textContent = found ? found.label : cur;
    };
    updateValueBadge();

    cfg.options.forEach(opt => {
      const b = document.createElement('button');
      b.className = 'scrub-opt' + (String(state.params[dialKey]) === String(opt.val) ? ' selected' : '');
      b.textContent = opt.label;
      b.addEventListener('click', () => {
        state.params[dialKey] = opt.val;
        // Mode dial presets smart shooting behavior while preserving fine customization
        if (dialKey === 'mode') {
          if (opt.val === 'PARTY') {
            state.params.flashMode = 'slow';
            state.params.flashPower = 88;
            state.params.flashFalloff = 78;
            state.params.motionBlur = 44;
          } else if (opt.val === 'LO-FI') {
            state.params.sensorType = 'vga';
            state.params.colorProfile = 'lofi';
          } else if (opt.val === 'CCD') {
            state.params.sensorType = 'ccd4';
            state.params.colorProfile = 'vivid';
          }
        }
        playTick();
        optsWrap.querySelectorAll('.scrub-opt').forEach(el => el.classList.remove('selected'));
        b.classList.add('selected');
        updateValueBadge();
        syncHudLabels();
      });
      optsWrap.appendChild(b);
    });

    panel.classList.remove('hidden');
  }

  /* =========================================================================
     9. EVENT LISTENERS & INTERACTION SETUP
     ========================================================================= */
  function setupEvents() {
    // 1. Sliding Brushed Metal Lens Cover
    const cover = document.getElementById('lens-cover');
    const openCover = () => {
      if (state.coverOpen) return;
      state.coverOpen = true;
      cover.classList.remove('closed');
      cover.classList.add('open');
      playStartupChime();
      // Auto-attempt live hardware camera on Android/mobile, fallback gracefully to 2000s scene
      startLiveCamera(state.facingMode);
    };
    cover.addEventListener('click', openCover);

    // Touch drag support on sliding lens cover
    let touchStartX = null;
    cover.addEventListener('touchstart', e => { touchStartX = e.touches[0].clientX; }, { passive: true });
    cover.addEventListener('touchmove', e => {
      if (touchStartX !== null && touchStartX - e.touches[0].clientX > 42) {
        touchStartX = null;
        openCover();
      }
    }, { passive: true });

    document.getElementById('btn-close-cover').addEventListener('click', () => {
      state.coverOpen = false;
      cover.classList.remove('open');
      cover.classList.add('closed');
      playTick();
      stopLiveCamera();
    });

    // 2. Top Bar Quick Pills
    document.getElementById('btn-osd-toggle').addEventListener('click', () => {
      state.osdVisible = !state.osdVisible;
      playTick();
      syncHudLabels();
    });

    document.getElementById('btn-flash-cycle').addEventListener('click', () => {
      const order = ['party', 'slow', 'fill', 'off'];
      const idx = order.indexOf(state.params.flashMode);
      state.params.flashMode = order[(idx + 1) % order.length];
      if (state.params.flashMode !== 'off' && state.params.flashPower < 25) {
        state.params.flashPower = 72;
      }
      playTick();
      syncHudLabels();
      showToast(`Flash: ${state.params.flashMode.toUpperCase()}`);
    });

    document.getElementById('btn-peaking').addEventListener('click', () => {
      state.peaking = !state.peaking;
      playTick();
      syncHudLabels();
      showToast(state.peaking ? 'Focus Peaking ON' : 'Focus Peaking OFF');
    });

    document.getElementById('btn-zebra').addEventListener('click', () => {
      state.zebra = !state.zebra;
      playTick();
      syncHudLabels();
      showToast(state.zebra ? '98% Clipping Zebras ON' : 'Zebras OFF');
    });

    document.getElementById('btn-sound').addEventListener('click', () => {
      state.soundOn = !state.soundOn;
      haptic(8);
      syncHudLabels();
    });

    document.getElementById('histogram-card').addEventListener('click', () => {
      state.histMode = state.histMode === 'rgb' ? 'luma' : 'rgb';
      document.getElementById('hist-mode-label').textContent = state.histMode.toUpperCase();
      playTick();
    });

    // Source & Flip Camera / Demo Scene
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
        const nextFacing = state.facingMode === 'environment' ? 'user' : 'environment';
        startLiveCamera(nextFacing);
      } else {
        state.demoSceneIdx = (state.demoSceneIdx + 1) % DEMO_SCENES.length;
        syncHudLabels();
        showToast(`Scene: ${DEMO_SCENES[state.demoSceneIdx].name}`);
      }
    });

    // 3. Viewfinder Tap-to-Focus
    const vfFrame = document.getElementById('viewfinder-frame');
    vfFrame.addEventListener('pointerdown', e => {
      const rect = vfFrame.getBoundingClientRect();
      state.focusX = Math.max(0.12, Math.min(0.88, (e.clientX - rect.left) / rect.width));
      state.focusY = Math.max(0.14, Math.min(0.86, (e.clientY - rect.top) / rect.height));
      const ret = document.getElementById('af-reticle');
      ret.style.left = (state.focusX * 100).toFixed(1) + '%';
      ret.style.top = (state.focusY * 100).toFixed(1) + '%';
      ret.classList.add('locked');
      playAfBeep();
      setTimeout(() => ret.classList.remove('locked'), 650);
    });

    // 4. Pro Dials & Zoom Rocker
    document.querySelectorAll('.pro-param-btn').forEach(btn => {
      btn.addEventListener('click', () => openDialScrubber(btn.dataset.dial));
    });

    document.querySelectorAll('.zoom-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        state.params.zoom = parseFloat(btn.dataset.zoom);
        playTick();
        syncHudLabels();
      });
    });

    // 5. Shutter Release
    document.getElementById('btn-shutter').addEventListener('click', capturePhoto);

    // 6. Deep FX Customization Drawer
    const fxDrawer = document.getElementById('fx-drawer');
    const openFx = (tabName = null) => {
      playTick();
      fxDrawer.classList.remove('hidden');
      if (tabName) {
        document.querySelectorAll('.fx-tab').forEach(t => t.classList.toggle('active', t.dataset.tab === tabName));
        document.querySelectorAll('.fx-panel').forEach(p => p.classList.toggle('active', p.id === 'panel-' + tabName));
      }
    };
    document.getElementById('btn-open-fx').addEventListener('click', () => openFx());
    document.getElementById('btn-preset-pill').addEventListener('click', () => openFx('presets'));
    document.getElementById('btn-close-fx').addEventListener('click', () => {
      playTick();
      fxDrawer.classList.add('hidden');
    });
    document.getElementById('btn-reset-fx').addEventListener('click', () => {
      applyPreset(FACTORY_PRESETS[0]);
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

    // Bind Sliders
    const sliderKeys = [
      'flashPower', 'flashFalloff', 'flashHarshness',
      'lumaGrain', 'chromaNoise', 'ccdSmear', 'jpegQuality',
      'profileStrength', 'lensSoftness', 'cornerSmear',
      'chromaticAberration', 'haloBloom', 'vignette',
      'shutterLag', 'motionBlur', 'stampGlow'
    ];
    sliderKeys.forEach(key => {
      const el = document.getElementById('ctrl-' + key);
      if (!el) return;
      el.addEventListener('input', () => {
        state.params[key] = parseFloat(el.value);
        state.activePresetName = 'Custom Setup';
        state.activePresetId = 'custom';
        syncHudLabels();
      });
    });

    // Bind Switches
    document.getElementById('ctrl-redEye').addEventListener('change', e => {
      state.params.redEye = e.target.checked;
      playTick();
    });
    document.getElementById('ctrl-stampEnabled').addEventListener('change', e => {
      state.params.stampEnabled = e.target.checked;
      playTick();
      syncHudLabels();
    });
    document.getElementById('ctrl-tftGrid').addEventListener('change', e => {
      state.tftGrid = e.target.checked;
      playTick();
      syncHudLabels();
    });

    // Bind Chip Selectors
    const bindChipRow = (id, paramKey, isStateRoot = false) => {
      document.querySelectorAll(`#${id} .m3-chip`).forEach(chip => {
        chip.addEventListener('click', () => {
          playTick();
          if (isStateRoot) {
            state[paramKey] = chip.dataset.val;
          } else {
            state.params[paramKey] = chip.dataset.val;
            state.activePresetName = 'Custom Setup';
            state.activePresetId = 'custom';
          }
          syncHudLabels();
        });
      });
    };
    bindChipRow('chips-flash-mode', 'flashMode');
    bindChipRow('chips-sensor-type', 'sensorType');
    bindChipRow('chips-color-profile', 'colorProfile');
    bindChipRow('chips-m3-seed', 'm3Seed', true);
    bindChipRow('chips-stamp-font', 'stampFont');
    bindChipRow('chips-stamp-format', 'stampFormat');
    bindChipRow('chips-stamp-color', 'stampColor');
    bindChipRow('chips-stamp-pos', 'stampPos');

    // Save Custom Preset
    document.getElementById('btn-save-preset').addEventListener('click', () => {
      const inp = document.getElementById('input-preset-name');
      const name = (inp.value || '').trim() || `My Cam #${userPresets.length + 1}`;
      const newPr = {
        id: 'user_' + Date.now(),
        name,
        desc: 'Custom User Preset',
        settings: { ...state.params }
      };
      userPresets.unshift(newPr);
      try { localStorage.setItem('cam2000_user_presets_v1', JSON.stringify(userPresets)); } catch (_) {}
      inp.value = '';
      applyPreset(newPr);
    });

    // 7. Gallery Modal Controls
    document.getElementById('btn-open-gallery').addEventListener('click', () => {
      playTick();
      openGallery(0);
    });
    document.getElementById('btn-close-gallery').addEventListener('click', () => {
      playTick();
      document.getElementById('gallery-modal').classList.add('hidden');
    });
    document.getElementById('btn-prev-photo').addEventListener('click', () => {
      if (state.photos.length === 0) return;
      state.galleryIndex = (state.galleryIndex - 1 + state.photos.length) % state.photos.length;
      playTick();
      renderGalleryView();
    });
    document.getElementById('btn-next-photo').addEventListener('click', () => {
      if (state.photos.length === 0) return;
      state.galleryIndex = (state.galleryIndex + 1) % state.photos.length;
      playTick();
      renderGalleryView();
    });
    document.getElementById('btn-save-device').addEventListener('click', () => {
      playTick();
      savePhotoToDevice(state.photos[state.galleryIndex]);
    });
    document.getElementById('btn-delete-photo').addEventListener('click', () => {
      if (state.photos.length === 0) return;
      state.photos.splice(state.galleryIndex, 1);
      state.galleryIndex = Math.max(0, Math.min(state.photos.length - 1, state.galleryIndex));
      try { localStorage.setItem('cam2000_photos_v1', JSON.stringify(state.photos.slice(0, 8))); } catch (_) {}
      playTick();
      updateGalleryBadge();
      renderGalleryView();
    });

    // 8. Apple Liquid Glass Dynamic Specular Highlight Tracking (Pointer + Gyroscope)
    window.addEventListener('pointermove', e => {
      const nx = (e.clientX / window.innerWidth) - 0.5;
      const ny = (e.clientY / window.innerHeight) - 0.5;
      const angle = Math.round((Math.atan2(ny, nx) * 180) / Math.PI + 135);
      document.documentElement.style.setProperty('--glass-angle', angle + 'deg');
    }, { passive: true });

    window.addEventListener('deviceorientation', e => {
      if (e.gamma !== null && e.beta !== null) {
        const angle = Math.round(135 + e.gamma * 1.4 + (e.beta - 45) * 0.8);
        document.documentElement.style.setProperty('--glass-angle', angle + 'deg');
      }
    }, { passive: true });

    // 9. Native Android Back Button Hook
    window.__handleAndroidBack = () => {
      const gal = document.getElementById('gallery-modal');
      if (!gal.classList.contains('hidden')) {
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
     10. MAIN RENDER LOOP
     ========================================================================= */
  function loop(nowMs) {
    if (!state.isCapturing) {
      renderFrameISP(nowMs / 1000, false);
      updateHistogramAndM3(nowMs);
    }
    requestAnimationFrame(loop);
  }

  renderPresetsGrid();
  updateGalleryBadge();
  syncHudLabels();
  setupEvents();
  requestAnimationFrame(loop);
})();
