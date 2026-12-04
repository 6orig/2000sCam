/**
 * Google Material You (Material Design 3 + Android 12-16 Monet Dynamic Color Engine)
 * Extracts real Android system wallpaper tonal colors via window.HLNative when on Android 12+,
 * and provides perceptual tonal palette generation for curated seed colors & light/dark themes.
 */
(function (global) {
  'use strict';

  const SEED_PRESETS = [
    { id: 'monet', name: 'Wallpaper Monet', hex: '#4FD8EB', isSystem: true },
    { id: 'emerald', name: 'Pixel Mint', hex: '#53DBC9' },
    { id: 'bay', name: 'Bay Sky', hex: '#7AB3FF' },
    { id: 'iris', name: 'Porcelain Iris', hex: '#C2B3FF' },
    { id: 'rose', name: 'Rose Quartz', hex: '#FFB1C8' },
    { id: 'amber', name: 'Solar Gold', hex: '#FFCA63' }
  ];

  function hexToHsl(hex) {
    let clean = String(hex || '#53DBC9').replace('#', '').trim();
    if (clean.length === 3) clean = clean.split('').map(c => c + c).join('');
    if (clean.length === 8) clean = clean.slice(2); // strip ARGB alpha if present
    const num = parseInt(clean, 16) || 0x53DBC9;
    const r = ((num >> 16) & 255) / 255;
    const g = ((num >> 8) & 255) / 255;
    const b = (num & 255) / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h = 0, s = 0;
    const l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case r: h = (g - b) / d + (g < b ? 6 : 0); break;
        case g: h = (b - r) / d + 2; break;
        case b: h = (r - g) / d + 4; break;
      }
      h *= 60;
    }
    return { h, s: s * 100, l: l * 100 };
  }

  function hslToHex(h, s, l) {
    h = ((h % 360) + 360) % 360;
    s = Math.max(0, Math.min(100, s)) / 100;
    l = Math.max(0, Math.min(100, l)) / 100;
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = l - c / 2;
    let r = 0, g = 0, b = 0;
    if (h < 60) { r = c; g = x; }
    else if (h < 120) { r = x; g = c; }
    else if (h < 180) { g = c; b = x; }
    else if (h < 240) { g = x; b = c; }
    else if (h < 300) { r = x; b = c; }
    else { r = c; b = x; }
    const toByte = v => Math.round((v + m) * 255).toString(16).padStart(2, '0');
    return `#${toByte(r)}${toByte(g)}${toByte(b)}`;
  }

  function hexToRgbTuple(hex) {
    let clean = String(hex || '#53DBC9').replace('#', '').trim();
    if (clean.length === 8) clean = clean.slice(2);
    const num = parseInt(clean, 16) || 0x53DBC9;
    return `${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}`;
  }

  function generateM3Scheme(seedHex, isDark) {
    const { h, s } = hexToHsl(seedHex);
    const sat = Math.max(42, Math.min(86, s));
    const secH = (h + 14) % 360;
    const terH = (h + 62) % 360;

    if (isDark) {
      return {
        primary: hslToHex(h, sat, 78),
        onPrimary: hslToHex(h, sat * 0.85, 15),
        primaryContainer: hslToHex(h, sat * 0.72, 26),
        onPrimaryContainer: hslToHex(h, sat * 0.90, 91),
        secondary: hslToHex(secH, sat * 0.36, 76),
        onSecondary: hslToHex(secH, sat * 0.45, 17),
        secondaryContainer: hslToHex(secH, sat * 0.42, 27),
        onSecondaryContainer: hslToHex(secH, sat * 0.52, 90),
        tertiary: hslToHex(terH, sat * 0.58, 79),
        onTertiary: hslToHex(terH, sat * 0.65, 17),
        tertiaryContainer: hslToHex(terH, sat * 0.55, 28),
        onTertiaryContainer: hslToHex(terH, sat * 0.70, 91),
        surfaceDim: hslToHex(h, 12, 6),
        surface: hslToHex(h, 14, 8),
        surfaceBright: hslToHex(h, 14, 21),
        surfaceContainerLowest: hslToHex(h, 16, 4),
        surfaceContainerLow: hslToHex(h, 14, 11),
        surfaceContainer: hslToHex(h, 14, 14),
        surfaceContainerHigh: hslToHex(h, 15, 18),
        surfaceContainerHighest: hslToHex(h, 16, 23),
        onSurface: hslToHex(h, 15, 92),
        onSurfaceVariant: hslToHex(h, 14, 74),
        outline: hslToHex(h, 12, 54),
        outlineVariant: hslToHex(h, 14, 28)
      };
    } else {
      return {
        primary: hslToHex(h, sat * 0.85, 36),
        onPrimary: '#ffffff',
        primaryContainer: hslToHex(h, sat * 0.78, 89),
        onPrimaryContainer: hslToHex(h, sat * 0.90, 13),
        secondary: hslToHex(secH, sat * 0.35, 38),
        onSecondary: '#ffffff',
        secondaryContainer: hslToHex(secH, sat * 0.45, 89),
        onSecondaryContainer: hslToHex(secH, sat * 0.55, 14),
        tertiary: hslToHex(terH, sat * 0.55, 37),
        onTertiary: '#ffffff',
        tertiaryContainer: hslToHex(terH, sat * 0.65, 90),
        onTertiaryContainer: hslToHex(terH, sat * 0.70, 14),
        surfaceDim: hslToHex(h, 16, 87),
        surface: hslToHex(h, 22, 97),
        surfaceBright: hslToHex(h, 25, 99),
        surfaceContainerLowest: '#ffffff',
        surfaceContainerLow: hslToHex(h, 22, 95),
        surfaceContainer: hslToHex(h, 20, 92),
        surfaceContainerHigh: hslToHex(h, 18, 89),
        surfaceContainerHighest: hslToHex(h, 18, 85),
        onSurface: hslToHex(h, 20, 11),
        onSurfaceVariant: hslToHex(h, 14, 31),
        outline: hslToHex(h, 12, 47),
        outlineVariant: hslToHex(h, 16, 79)
      };
    }
  }

  class MaterialYouEngine {
    constructor() {
      this.seedId = localStorage.getItem('hlcam_m3_seed') || 'monet';
      this.themeMode = localStorage.getItem('hlcam_m3_mode') || 'dark'; // 'dark' | 'light' | 'auto'
      this.nativeMonet = null;
      this.activeScheme = null;
    }

    queryNativeMonet() {
      try {
        if (global.HLNative && typeof global.HLNative.getMaterialYouJson === 'function') {
          const raw = global.HLNative.getMaterialYouJson();
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && parsed.supported) {
              this.nativeMonet = parsed;
              return parsed;
            }
          }
        }
      } catch (err) {
        console.warn('MaterialYou native lookup skipped:', err);
      }
      return null;
    }

    isDarkActive() {
      if (this.themeMode === 'dark') return true;
      if (this.themeMode === 'light') return false;
      if (this.nativeMonet && typeof this.nativeMonet.nightMode === 'boolean') {
        return this.nativeMonet.nightMode;
      }
      return !(global.matchMedia && global.matchMedia('(prefers-color-scheme: light)').matches);
    }

    apply() {
      this.queryNativeMonet();
      const dark = this.isDarkActive();
      let scheme = null;

      if (this.seedId === 'monet' && this.nativeMonet && this.nativeMonet.primaryDark) {
        // Build full M3 scheme anchored on real Android 12+ system_accent1..3 & neutral1..2!
        const seedHex = dark ? this.nativeMonet.primaryDark : this.nativeMonet.primaryLight;
        scheme = generateM3Scheme(seedHex, dark);
        if (dark) {
          scheme.primary = this.nativeMonet.primaryDark || scheme.primary;
          scheme.onPrimary = this.nativeMonet.onPrimaryDark || scheme.onPrimary;
          scheme.primaryContainer = this.nativeMonet.primaryContainerDark || scheme.primaryContainer;
          scheme.onPrimaryContainer = this.nativeMonet.onPrimaryContainerDark || scheme.onPrimaryContainer;
          scheme.secondary = this.nativeMonet.secondaryDark || scheme.secondary;
          scheme.secondaryContainer = this.nativeMonet.secondaryContainerDark || scheme.secondaryContainer;
          scheme.tertiary = this.nativeMonet.tertiaryDark || scheme.tertiary;
          scheme.tertiaryContainer = this.nativeMonet.tertiaryContainerDark || scheme.tertiaryContainer;
          scheme.surface = this.nativeMonet.surfaceDark || scheme.surface;
          scheme.surfaceContainer = this.nativeMonet.surfaceContainerDark || scheme.surfaceContainer;
          scheme.surfaceContainerHigh = this.nativeMonet.surfaceContainerHighDark || scheme.surfaceContainerHigh;
        } else {
          scheme.primary = this.nativeMonet.primaryLight || scheme.primary;
          scheme.primaryContainer = this.nativeMonet.primaryContainerLight || scheme.primaryContainer;
          scheme.secondary = this.nativeMonet.secondaryLight || scheme.secondary;
          scheme.secondaryContainer = this.nativeMonet.secondaryContainerLight || scheme.secondaryContainer;
          scheme.tertiary = this.nativeMonet.tertiaryLight || scheme.tertiary;
          scheme.surface = this.nativeMonet.surfaceLight || scheme.surface;
        }
      } else {
        const preset = SEED_PRESETS.find(p => p.id === this.seedId) || SEED_PRESETS[1];
        scheme = generateM3Scheme(preset.hex, dark);
      }

      this.activeScheme = scheme;
      const root = document.documentElement;
      root.setAttribute('data-theme', dark ? 'dark' : 'light');

      const map = {
        '--md-primary': scheme.primary,
        '--md-on-primary': scheme.onPrimary,
        '--md-primary-container': scheme.primaryContainer,
        '--md-on-primary-container': scheme.onPrimaryContainer,
        '--md-secondary': scheme.secondary,
        '--md-on-secondary': scheme.onSecondary,
        '--md-secondary-container': scheme.secondaryContainer,
        '--md-on-secondary-container': scheme.onSecondaryContainer,
        '--md-tertiary': scheme.tertiary,
        '--md-on-tertiary': scheme.onTertiary,
        '--md-tertiary-container': scheme.tertiaryContainer,
        '--md-on-tertiary-container': scheme.onTertiaryContainer,
        '--md-surface-dim': scheme.surfaceDim,
        '--md-surface': scheme.surface,
        '--md-surface-bright': scheme.surfaceBright,
        '--md-surface-container-lowest': scheme.surfaceContainerLowest,
        '--md-surface-container-low': scheme.surfaceContainerLow,
        '--md-surface-container': scheme.surfaceContainer,
        '--md-surface-container-high': scheme.surfaceContainerHigh,
        '--md-surface-container-highest': scheme.surfaceContainerHighest,
        '--md-on-surface': scheme.onSurface,
        '--md-on-surface-variant': scheme.onSurfaceVariant,
        '--md-outline': scheme.outline,
        '--md-outline-variant': scheme.outlineVariant,
        '--md-primary-rgb': hexToRgbTuple(scheme.primary),
        '--md-surface-rgb': hexToRgbTuple(scheme.surface),
        '--md-surface-container-rgb': hexToRgbTuple(scheme.surfaceContainer)
      };

      for (const [k, v] of Object.entries(map)) {
        root.style.setProperty(k, v);
      }
      return scheme;
    }

    setSeed(seedId) {
      this.seedId = seedId;
      localStorage.setItem('hlcam_m3_seed', seedId);
      return this.apply();
    }

    setThemeMode(mode) {
      this.themeMode = mode;
      localStorage.setItem('hlcam_m3_mode', mode);
      return this.apply();
    }

    getPresets() {
      return SEED_PRESETS;
    }
  }

  global.HLMaterialYou = new MaterialYouEngine();
})(window);
