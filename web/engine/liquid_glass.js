/**
 * HLcam Liquid Glass: injects the prism-refraction SVG filter, marks every UI surface as glass (also dynamically
 * created ones), tracks the finger for the specular highlight, plays a jelly squish on press, and mirrors the live
 * viewfinder into a blurred backdrop so the glass has colorful content to refract.
 */
(function (g) {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('width', '0'); svg.setAttribute('height', '0');
  svg.style.position = 'absolute';
  svg.innerHTML = `<defs><filter id="lg-prism" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency="0.012 0.018" numOctaves="2" seed="7" result="noise"/>
    <feGaussianBlur in="noise" stdDeviation="2" result="nb"/>
    <feDisplacementMap in="SourceGraphic" in2="nb" scale="22" xChannelSelector="R" yChannelSelector="G" result="d"/>
    <feColorMatrix in="d" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="r"/>
    <feColorMatrix in="d" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="gg"/>
    <feColorMatrix in="d" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="b"/>
    <feOffset in="r" dx="2.2" dy="0" result="ro"/><feOffset in="b" dx="-2.2" dy="0" result="bo"/>
    <feBlend in="ro" in2="gg" mode="screen" result="rg"/><feBlend in="rg" in2="bo" mode="screen"/>
  </filter></defs>`;
  document.body.appendChild(svg);

  const GLASS = [
    'button', '.m3-chip-btn', '.m3-icon-btn', '.zoom-pill', '.seg-btn', '.rocker-btn', '.preset-pill-card', '.prompt-suggestion',
    '.m3-nav-item', '.m3-swatch', '.swatch-circle', '.m3-top-bar', '.hl-mode-bar', '.camera-controls-deck', '.video-servo-card',
    '.zoom-control-block', '.m3-zoom-slider-wrap', '.m3-segmented-group', '.m3-nav-bar', '.chat-header', '.chat-composer',
    '.chat-welcome-card', '.chat-bubble', '.ai-diagnosis-card', '.ai-progress-box', '.sim-rig-panel', '.vf-stat-chip',
    '.horizon-scanner-pill', '.rec-timer-pill', '.m3-toast', '.studio-controls', '.sheet-top-bar', '.m3-sheet', '.bottom-sheet',
    '.full-sheet', '.settings-section', '.m3-switch-row', '.film-item', '.lens-hw-badge', '.nav-pill', '.compare-tag',
    'input[type="text"]', 'textarea', 'select'
  ].join(',');
  const PRISM = '.m3-top-bar,.camera-controls-deck,.m3-nav-bar,.chat-composer,.chat-header,.m3-sheet,.bottom-sheet,.full-sheet,.chat-welcome-card';
  const SKIP = '.fx-modal *, .fx-sheet, .preset-cat-row button.lg-skip';

  function mark(el) {
    if (!(el instanceof Element) || el.closest('.fx-sheet') || el.classList.contains('lg')) return;
    el.classList.add('lg');
    if (el.matches(PRISM)) el.classList.add('lg-prism');
    if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
  }
  function scan(root) {
    if (root.matches && root.matches(GLASS)) mark(root);
    root.querySelectorAll && root.querySelectorAll(GLASS).forEach(mark);
  }
  scan(document.body);
  new MutationObserver((muts) => {
    for (const m of muts) m.addedNodes.forEach((n) => { if (n.nodeType === 1) scan(n); });
  }).observe(document.body, { childList: true, subtree: true });

  // finger-following specular highlight + jelly squish
  document.addEventListener('pointermove', (e) => {
    const el = e.target.closest && e.target.closest('.lg');
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 100).toFixed(0) + '%');
    el.style.setProperty('--my', ((e.clientY - r.top) / r.height * 100).toFixed(0) + '%');
  }, { passive: true, capture: true });
  document.addEventListener('pointerdown', (e) => {
    const el = e.target.closest && e.target.closest('.lg');
    if (!el) return;
    el.classList.remove('lg-jelly'); void el.offsetWidth; el.classList.add('lg-jelly');
    el.addEventListener('animationend', () => el.classList.remove('lg-jelly'), { once: true });
  }, { passive: true, capture: true });

  // live blurred backdrop from the viewfinder + phone-tilt driven default highlight
  const bd = document.createElement('canvas');
  bd.id = 'glassBackdrop'; bd.width = 48; bd.height = 86;
  document.body.insertBefore(bd, document.body.firstChild);
  const bctx = bd.getContext('2d');
  const vf = document.getElementById('viewfinderCanvas');
  let n = 0;
  function loop() {
    requestAnimationFrame(loop);
    if ((n++ % 3) !== 0) return;
    try {
      if (vf && vf.width > 0) {
        const s = Math.max(bd.width / vf.width, bd.height / vf.height);
        const w = vf.width * s, h = vf.height * s;
        bctx.drawImage(vf, (bd.width - w) / 2, (bd.height - h) / 2, w, h);
      }
      const he = g.HLHorizonEngine;
      if (he) document.documentElement.style.setProperty('--gx', (50 + Math.max(-1, Math.min(1, he.upX || 0)) * 45).toFixed(0) + '%');
    } catch (_) {}
  }
  requestAnimationFrame(loop);
})(window);
