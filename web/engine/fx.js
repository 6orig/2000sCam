/**
 * HLcam FX state + FX control sheet (stabilization, AI video enhance, look effects, overlays).
 * State lives in window.HLFx.d and is read every frame by the renderer / stabilizer.
 */
(function (g) {
  'use strict';
  const DEF = {
    stab: true, stabStrength: 0.6, stabInvert: false,
    enhance: false, enhanceStrength: 0.6,
    intensity: 1.0, expComp: 0, grainAdd: 0, vigAdd: 0,
    bloom: 0, halation: 0, ca: 0, fish: 0, leak: 0, vhs: 0, soft: 0, pixel: 0, flash: 0, poster: 0, fade: 0, cross: 0, sepia: 0,
    stamp: false, grid: false, timer: 0, sound: true
  };
  let d = Object.assign({}, DEF);
  try { d = Object.assign(d, JSON.parse(localStorage.getItem('hlcam_fx') || '{}')); } catch (_) {}
  const save = () => { try { localStorage.setItem('hlcam_fx', JSON.stringify(d)); } catch (_) {} };
  const HLFx = { d, DEF, save, reset() { Object.assign(d, DEF); save(); build(); applyOverlays(); } };
  g.HLFx = HLFx;

  const $ = (id) => document.getElementById(id);

  // ---- overlays: grid + shutter sound + self timer
  function applyOverlays() {
    const frame = $('viewfinderFrame');
    if (!frame) return;
    let grid = $('fxGrid');
    if (!grid) {
      grid = document.createElement('div');
      grid.id = 'fxGrid';
      frame.appendChild(grid);
    }
    grid.style.display = d.grid ? 'block' : 'none';
  }

  let audioCtx = null;
  function clickSound() {
    if (!d.sound) return;
    try {
      audioCtx = audioCtx || new (g.AudioContext || g.webkitAudioContext)();
      const t = audioCtx.currentTime;
      const o = audioCtx.createOscillator();
      const gn = audioCtx.createGain();
      o.type = 'square';
      o.frequency.setValueAtTime(1800, t);
      o.frequency.exponentialRampToValueAtTime(240, t + 0.06);
      gn.gain.setValueAtTime(0.16, t);
      gn.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      o.connect(gn); gn.connect(audioCtx.destination);
      o.start(t); o.stop(t + 0.1);
    } catch (_) {}
  }

  let timerBusy = false;
  function bindShutter() {
    const sh = $('btnShutter');
    if (!sh) return;
    sh.addEventListener('click', (e) => {
      const isVideo = sh.classList.contains('video-mode');
      if (isVideo) return;
      if (d.timer > 0 && !g.__hlTimerFire) {
        e.stopImmediatePropagation();
        e.preventDefault();
        if (timerBusy) return;
        timerBusy = true;
        let n = d.timer;
        const badge = $('activePresetBadge');
        const old = badge ? badge.textContent : '';
        const tick = () => {
          if (n <= 0) {
            if (badge) badge.textContent = old;
            timerBusy = false;
            g.__hlTimerFire = true;
            sh.click();
            g.__hlTimerFire = false;
            return;
          }
          if (badge) badge.textContent = `Timer ${n}…`;
          n -= 1;
          setTimeout(tick, 1000);
        };
        tick();
        return;
      }
      clickSound();
    }, true);
  }

  // ---- panel
  const SLIDERS_LOOK = [
    ['intensity', 'Filter intensity', 0, 1, 0.01],
    ['expComp', 'Exposure comp', -1.5, 1.5, 0.05],
    ['grainAdd', 'Film grain +', 0, 1, 0.01],
    ['vigAdd', 'Vignette +', 0, 1, 0.01]
  ];
  const SLIDERS_FX = [
    ['bloom', 'Bloom / glow'], ['halation', 'Halation (red glow)'], ['soft', 'Dreamy soft focus'],
    ['ca', 'Chromatic aberration'], ['fish', 'Fisheye lens'], ['leak', 'Light leaks'],
    ['vhs', 'VHS scanlines + wobble'], ['pixel', 'Low-res pixel digicam'], ['poster', '2000s color banding'],
    ['flash', 'Direct flash look'], ['fade', 'Faded blacks'], ['cross', 'Cross-process'], ['sepia', 'Sepia tone']
  ];

  function row(label, ctrl) {
    const r = document.createElement('div');
    r.className = 'fx-row';
    const l = document.createElement('span');
    l.textContent = label;
    r.appendChild(l);
    r.appendChild(ctrl);
    return r;
  }
  function toggle(key, onChange) {
    const b = document.createElement('button');
    b.className = 'fx-toggle' + (d[key] ? ' on' : '');
    b.textContent = d[key] ? 'ON' : 'OFF';
    b.addEventListener('click', () => {
      d[key] = !d[key]; save();
      b.classList.toggle('on', d[key]);
      b.textContent = d[key] ? 'ON' : 'OFF';
      if (onChange) onChange();
    });
    return b;
  }
  function slider(key, min, max, step) {
    const wrap = document.createElement('div');
    wrap.className = 'fx-slider';
    const i = document.createElement('input');
    i.type = 'range'; i.min = min; i.max = max; i.step = step; i.value = d[key];
    const v = document.createElement('b');
    const fmt = () => { v.textContent = (+d[key]).toFixed(2); };
    fmt();
    i.addEventListener('input', () => { d[key] = parseFloat(i.value); fmt(); save(); });
    wrap.appendChild(i); wrap.appendChild(v);
    return wrap;
  }
  function section(title, note) {
    const s = document.createElement('div');
    s.className = 'fx-section';
    const h = document.createElement('h3');
    h.textContent = title;
    s.appendChild(h);
    if (note) {
      const p = document.createElement('p');
      p.textContent = note;
      s.appendChild(p);
    }
    return s;
  }

  function build() {
    const body = $('fxBody');
    if (!body) return;
    body.innerHTML = '';

    let s = section('Stabilization', 'Gyro-based electronic stabilization. Crops a little and cancels hand shake. Horizon lock is separate and untouched.');
    s.appendChild(row('Stabilize', toggle('stab')));
    s.appendChild(row('Strength', slider('stabStrength', 0, 1, 0.01)));
    s.appendChild(row('Flip axes (if shake gets worse)', toggle('stabInvert')));
    body.appendChild(s);

    s = section('AI Video Enhance', 'Live GPU denoise + motion-aware deblur (uses gyro to find the blur direction). Works in video and photo preview.');
    s.appendChild(row('Enhance', toggle('enhance')));
    s.appendChild(row('Strength', slider('enhanceStrength', 0, 1, 0.01)));
    body.appendChild(s);

    s = section('Look');
    for (const [k, l, mn, mx, st] of SLIDERS_LOOK) s.appendChild(row(l, slider(k, mn, mx, st)));
    body.appendChild(s);

    s = section('Effects');
    for (const [k, l] of SLIDERS_FX) s.appendChild(row(l, slider(k, 0, 1, 0.01)));
    body.appendChild(s);

    s = section('Overlays & capture');
    s.appendChild(row('2000s date stamp', toggle('stamp')));
    s.appendChild(row('Grid (rule of thirds)', toggle('grid', applyOverlays)));
    s.appendChild(row('Shutter sound', toggle('sound')));
    const seg = document.createElement('div');
    seg.className = 'fx-seg';
    [0, 3, 10].forEach((n) => {
      const b = document.createElement('button');
      b.textContent = n === 0 ? 'Off' : n + 's';
      if (d.timer === n) b.classList.add('on');
      b.addEventListener('click', () => {
        d.timer = n; save();
        seg.querySelectorAll('button').forEach(x => x.classList.remove('on'));
        b.classList.add('on');
      });
      seg.appendChild(b);
    });
    s.appendChild(row('Self-timer', seg));
    body.appendChild(s);

    const rs = document.createElement('button');
    rs.className = 'fx-reset';
    rs.textContent = 'Reset all FX';
    rs.addEventListener('click', () => HLFx.reset());
    body.appendChild(rs);
  }

  function init() {
    const modal = document.createElement('div');
    modal.id = 'fxModal';
    modal.className = 'fx-modal';
    modal.innerHTML = '<div class="fx-sheet"><div class="fx-handle"></div><div class="fx-head"><b>FX Studio</b><button id="fxClose" aria-label="Close">✕</button></div><div id="fxBody" class="fx-body"></div></div>';
    document.getElementById('appRoot').appendChild(modal);
    $('fxClose').addEventListener('click', () => modal.classList.remove('open'));
    modal.addEventListener('click', (e) => { if (e.target === modal) modal.classList.remove('open'); });

    const actions = document.querySelector('.top-actions');
    if (actions) {
      const b = document.createElement('button');
      b.id = 'btnOpenFx';
      b.className = 'm3-chip-btn primary-tonal';
      b.innerHTML = '<span>FX</span>';
      b.addEventListener('click', () => { build(); modal.classList.add('open'); });
      actions.insertBefore(b, actions.firstChild);
    }
    applyOverlays();
    bindShutter();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(window);
