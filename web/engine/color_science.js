/**
 * HLcam Real-Time WebGL GPU Horizon-Lock & Optical Color-Science Renderer
 *
 * Performs in a single 60/120fps GPU shader pass:
 * 1. Exact 360° Horizon Lock counter-rotation + 2D EIS shake offset + front-camera mirror
 * 2. Hybrid Optical Zoom scaling + seamless dual-texture crossfade during physical lens handoff
 * 3. Luminance micro-contrast acuity sharpening (5-tap unsharp mask in shader)
 * 4. Trademark-safe German Rangefinder (Wetzlar M-Series) & Swedish Medium-Format (Nordic HNCS)
 *    optical color-science presets (3x3 color matrices, filmic toe/shoulder curves, selective HSL,
 *    cos^4 natural optical vignette, and fine silver grain).
 */
(function (global) {
  'use strict';

  const PRESETS = [
    {
      id: 'natural',
      name: 'Standard',
      badge: 'NEUTRAL',
      subtitle: 'True-to-life reference color',
      accent: '#94F7E2',
      params: {
        exposure: 0.0, contrast: 1.02, saturation: 1.02,
        shadowToe: 0.0, highlightRolloff: 0.08,
        warmth: 0.0, tint: 0.0,
        redBoost: 0.0, skyShift: 0.0, skinGold: 0.0,
        vignette: 0.04, clarity: 0.14, grain: 0.0, mono: 0, splitShadowTeal: 0.0
      }
    },
    {
      id: 'm_authentic',
      name: 'M-Authentic',
      badge: 'WETZLAR',
      subtitle: 'German Rangefinder • Deep Shadows & Natural Vignette',
      accent: '#FF6B6B',
      params: {
        exposure: -0.03, contrast: 1.18, saturation: 0.90,
        shadowToe: 0.22, highlightRolloff: 0.24,
        warmth: 0.025, tint: 0.005,
        redBoost: 0.16, skyShift: -0.05, skinGold: 0.06,
        vignette: 0.28, clarity: 0.34, grain: 0.018, mono: 0, splitShadowTeal: 0.04
      }
    },
    {
      id: 'm_vibrant',
      name: 'M-Vibrant',
      badge: 'WETZLAR',
      subtitle: 'German Rangefinder • Iconic Crimson & Cobalt Chrome',
      accent: '#FF4757',
      params: {
        exposure: 0.01, contrast: 1.16, saturation: 1.20,
        shadowToe: 0.14, highlightRolloff: 0.18,
        warmth: 0.018, tint: 0.008,
        redBoost: 0.28, skyShift: -0.10, skinGold: 0.08,
        vignette: 0.20, clarity: 0.30, grain: 0.010, mono: 0, splitShadowTeal: 0.05
      }
    },
    {
      id: 'm_monochrom',
      name: 'M-Monochrom',
      badge: 'WETZLAR B&W',
      subtitle: 'Silver-Halide Monochrome • Optical Red-Yellow Filter',
      accent: '#E2E8F0',
      params: {
        exposure: 0.0, contrast: 1.26, saturation: 0.0,
        shadowToe: 0.25, highlightRolloff: 0.22,
        warmth: 0.0, tint: 0.0,
        redBoost: 0.0, skyShift: 0.0, skinGold: 0.0,
        vignette: 0.30, clarity: 0.42, grain: 0.032, mono: 1, splitShadowTeal: 0.0
      }
    },
    {
      id: 'h_natural',
      name: 'HNCS Natural',
      badge: 'NORDIC MF',
      subtitle: 'Swedish Medium-Format • Creamy Roll-Off & Pure Skin',
      accent: '#FFA94D',
      params: {
        exposure: 0.02, contrast: 1.06, saturation: 1.07,
        shadowToe: 0.05, highlightRolloff: 0.36,
        warmth: 0.032, tint: -0.006,
        redBoost: 0.06, skyShift: 0.14, skinGold: 0.22,
        vignette: 0.10, clarity: 0.22, grain: 0.006, mono: 0, splitShadowTeal: 0.03
      }
    },
    {
      id: 'h_xpan',
      name: 'Nordic Gold',
      badge: 'NORDIC XPAN',
      subtitle: 'Medium-Format Cinema • Golden Highlights & Teal Depth',
      accent: '#FFD43B',
      params: {
        exposure: 0.01, contrast: 1.12, saturation: 1.09,
        shadowToe: 0.12, highlightRolloff: 0.32,
        warmth: 0.058, tint: -0.010,
        redBoost: 0.12, skyShift: 0.18, skinGold: 0.26,
        vignette: 0.18, clarity: 0.24, grain: 0.016, mono: 0, splitShadowTeal: 0.14
      }
    }
  ];

  const VERT_SRC = `
    attribute vec2 a_pos;
    void main() {
      gl_Position = vec4(a_pos, 0.0, 1.0);
    }
  `;

  const FRAG_SRC = `
    precision highp float;

    uniform sampler2D u_tex;
    uniform sampler2D u_prevTex;
    uniform float u_crossfade;     // 0.0 = current lens only, >0 blends frozen previous frame

    uniform vec2 u_outSize;        // (outW, outH)
    uniform vec2 u_drawSize;       // (drawW, drawH) scaled source size in output pixels
    uniform vec2 u_texelStep;      // (1/srcW, 1/srcH)
    uniform vec2 u_eisOffset;      // (eisX * outW, eisY * outH)
    uniform float u_phi;           // CW counter-rotation radians
    uniform float u_mirror;        // 1.0 for front camera, 0.0 for rear

    // Optical color-science uniforms
    uniform float u_exposure;
    uniform float u_contrast;
    uniform float u_saturation;
    uniform float u_shadowToe;
    uniform float u_highlightRolloff;
    uniform float u_warmth;
    uniform float u_tint;
    uniform float u_redBoost;
    uniform float u_skyShift;
    uniform float u_skinGold;
    uniform float u_vignette;
    uniform float u_clarity;
    uniform float u_grain;
    uniform float u_mono;
    uniform float u_splitTeal;
    uniform float u_seed;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    vec2 computeSourceUV(vec2 fragTopLeft) {
      vec2 center = u_outSize * 0.5 + u_eisOffset;
      vec2 d = fragTopLeft - center;
      float c = cos(u_phi);
      float s = sin(u_phi);
      // Exact inverse of Canvas2D rotate(+u_phi) followed by optional scale(-1, 1)
      vec2 rot = vec2(d.x * c + d.y * s, -d.x * s + d.y * c);
      if (u_mirror > 0.5) {
        rot.x = -rot.x;
      }
      return clamp(rot / u_drawSize + 0.5, vec2(0.001), vec2(0.999));
    }

    vec3 applyOpticalColorScience(vec3 col, vec2 normScreenPos, vec2 fragCoord) {
      // 1. Exposure in linear-ish domain
      col *= exp2(u_exposure);

      // 2. White balance warmth (amber/blue) & tint (magenta/green)
      col.r += u_warmth * 0.85 + u_tint * 0.35;
      col.g -= u_tint * 0.55;
      col.b -= u_warmth * 0.90 - u_tint * 0.25;
      col = clamp(col, 0.0, 1.5);

      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));

      if (u_mono > 0.5) {
        // Wetzlar M-Monochrom optical yellow-red filter spectral response
        float silver = dot(clamp(col, 0.0, 1.0), vec3(0.34, 0.56, 0.10));
        // Filmic S-curve with deep shadow toe & highlight shoulder
        silver = silver / (1.0 + u_highlightRolloff * silver) * (1.0 + u_highlightRolloff * 0.75);
        silver = pow(clamp(silver, 0.0, 1.0), 1.0 + u_shadowToe * 0.55);
        silver = clamp((silver - 0.5) * u_contrast + 0.5, 0.0, 1.0);
        col = vec3(silver);
      } else {
        // Selective German Rangefinder crimson boost & Nordic HNCS skin/sky harmony
        float chroma = max(col.r, max(col.g, col.b)) - min(col.r, min(col.g, col.b));
        float redMask = clamp((col.r - max(col.g, col.b)) * 3.2, 0.0, 1.0) * smoothstep(0.05, 0.25, chroma);
        col.r += redMask * u_redBoost * 0.16;
        col.g -= redMask * u_redBoost * 0.04;

        // Skin tone amber-gold fidelity (Nordic HNCS signature)
        float skinMask = clamp((col.r - col.b) * 2.2, 0.0, 1.0) * clamp(1.0 - abs(col.r - col.g * 1.28) * 3.0, 0.0, 1.0);
        col.r += skinMask * u_skinGold * 0.055;
        col.g += skinMask * u_skinGold * 0.032;

        // Sky cyan/cobalt separation
        float skyMask = clamp((col.b - col.r) * 2.6, 0.0, 1.0);
        col.g += skyMask * u_skyShift * 0.11;
        col.b += skyMask * (-u_skyShift) * 0.08;

        // Shadow teal split-toning (subtle cinema depth)
        float shadowWeight = (1.0 - smoothstep(0.0, 0.48, luma)) * u_splitTeal;
        col.g += shadowWeight * 0.045;
        col.b += shadowWeight * 0.065;
        col.r -= shadowWeight * 0.030;

        // Creamy Medium-Format highlight roll-off (Reinhard-style shoulder)
        col = col / (1.0 + u_highlightRolloff * col) * (1.0 + u_highlightRolloff * 0.82);

        // Rangefinder shadow toe density
        col = pow(clamp(col, 0.0, 1.0), vec3(1.0 + u_shadowToe * 0.42));

        // Filmic contrast around mid-grey 0.46
        col = clamp((col - 0.46) * u_contrast + 0.46, 0.0, 1.0);

        // Perceptual saturation with highlight desaturation roll-off (prevents neon clipping)
        float newLuma = dot(col, vec3(0.2126, 0.7152, 0.0722));
        float hiProt = 1.0 - smoothstep(0.72, 0.98, newLuma) * 0.32;
        col = clamp(mix(vec3(newLuma), col, u_saturation * hiProt), 0.0, 1.0);
      }

      // 3. Natural cos^4 optical lens vignette
      vec2 centered = normScreenPos - 0.5;
      float r2 = dot(centered, centered) * 2.2;
      float vig = 1.0 - u_vignette * r2 * 0.68;
      col *= clamp(vig, 0.35, 1.0);

      // 4. Organic fine silver halide micro-grain
      if (u_grain > 0.001) {
        float n = hash12(fragCoord + vec2(u_seed * 71.7, u_seed * 19.3)) - 0.5;
        float midMask = 1.0 - abs(dot(col, vec3(0.333)) - 0.5) * 1.4;
        col = clamp(col + n * u_grain * clamp(midMask, 0.25, 1.0), 0.0, 1.0);
      }

      return col;
    }

    void main() {
      vec2 fragTopLeft = vec2(gl_FragCoord.x, u_outSize.y - gl_FragCoord.y);
      vec2 uv = computeSourceUV(fragTopLeft);

      vec3 col = texture2D(u_tex, uv).rgb;

      // 5-tap GPU luminance micro-acuity (optical clarity)
      if (u_clarity > 0.01) {
        vec3 n = texture2D(u_tex, uv + vec2(0.0, -u_texelStep.y)).rgb;
        vec3 s = texture2D(u_tex, uv + vec2(0.0,  u_texelStep.y)).rgb;
        vec3 e = texture2D(u_tex, uv + vec2( u_texelStep.x, 0.0)).rgb;
        vec3 w = texture2D(u_tex, uv + vec2(-u_texelStep.x, 0.0)).rgb;
        vec3 blur = (n + s + e + w) * 0.25;
        float detailLuma = dot(col - blur, vec3(0.299, 0.587, 0.114));
        col = clamp(col + vec3(detailLuma) * u_clarity * 1.35, 0.0, 1.0);
      }

      vec2 normScreen = fragTopLeft / u_outSize;
      col = applyOpticalColorScience(col, normScreen, gl_FragCoord.xy);

      if (u_crossfade > 0.005) {
        // u_prevTex holds an already-rendered output canvas snapshot (top-left UV)
        vec3 prevCol = texture2D(u_prevTex, normScreen).rgb;
        col = mix(col, prevCol, clamp(u_crossfade, 0.0, 1.0));
      }

      gl_FragColor = vec4(col, 1.0);
    }
  `;

  class ColorScienceRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.presetId = localStorage.getItem('hlcam_preset') || 'natural';
      this.gl = null;
      this.ctx2d = null;
      this.program = null;
      this.uniforms = {};
      this.texCurrent = null;
      this.texPrev = null;
      this.freezeCanvas = document.createElement('canvas');
      this.crossfadeAlpha = 0;
      this.frameCounter = 0;

      this._initGL();
    }

    getPresets() {
      return PRESETS;
    }

    getActivePreset() {
      return PRESETS.find(p => p.id === this.presetId) || PRESETS[0];
    }

    setPreset(id) {
      if (PRESETS.some(p => p.id === id)) {
        this.presetId = id;
        localStorage.setItem('hlcam_preset', id);
      }
      return this.getActivePreset();
    }

    captureLensCrossfadeSnapshot() {
      try {
        if (this.canvas.width > 0 && this.canvas.height > 0) {
          this.freezeCanvas.width = this.canvas.width;
          this.freezeCanvas.height = this.canvas.height;
          const fctx = this.freezeCanvas.getContext('2d');
          fctx.drawImage(this.canvas, 0, 0);
          if (this.gl && this.texPrev) {
            const gl = this.gl;
            gl.bindTexture(gl.TEXTURE_2D, this.texPrev);
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.freezeCanvas);
          }
          this.crossfadeAlpha = 1.0;
        }
      } catch (_) { /* ignore */ }
    }

    _compileShader(gl, type, src) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        const info = gl.getShaderInfoLog(sh);
        gl.deleteShader(sh);
        throw new Error('Shader compile failed: ' + info);
      }
      return sh;
    }

    _createTexture(gl) {
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      // Initialize 1x1 black pixel so texture is always complete
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
      return tex;
    }

    _initGL() {
      try {
        const gl = this.canvas.getContext('webgl2', { preserveDrawingBuffer: true, alpha: false, antialias: false })
          || this.canvas.getContext('webgl', { preserveDrawingBuffer: true, alpha: false, antialias: false });
        if (!gl) throw new Error('WebGL unavailable');

        const vs = this._compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
        const fs = this._compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
        const prog = gl.createProgram();
        gl.attachShader(prog, vs);
        gl.attachShader(prog, fs);
        gl.linkProgram(prog);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
          throw new Error('Program link failed: ' + gl.getProgramInfoLog(prog));
        }

        const quad = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, quad);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
          -1, -1,  1, -1,  -1, 1,
          -1,  1,  1, -1,   1, 1
        ]), gl.STATIC_DRAW);

        const aPos = gl.getAttribLocation(prog, 'a_pos');
        gl.enableVertexAttribArray(aPos);
        gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

        const uNames = [
          'u_tex', 'u_prevTex', 'u_crossfade', 'u_outSize', 'u_drawSize', 'u_texelStep',
          'u_eisOffset', 'u_phi', 'u_mirror',
          'u_exposure', 'u_contrast', 'u_saturation', 'u_shadowToe', 'u_highlightRolloff',
          'u_warmth', 'u_tint', 'u_redBoost', 'u_skyShift', 'u_skinGold',
          'u_vignette', 'u_clarity', 'u_grain', 'u_mono', 'u_splitTeal', 'u_seed'
        ];
        for (const name of uNames) {
          this.uniforms[name] = gl.getUniformLocation(prog, name);
        }

        this.texCurrent = this._createTexture(gl);
        this.texPrev = this._createTexture(gl);
        this.program = prog;
        this.gl = gl;
      } catch (err) {
        console.warn('Falling back to Canvas2D renderer:', err);
        this.gl = null;
        this.ctx2d = this.canvas.getContext('2d', { alpha: false });
      }
    }

    /**
     * Renders one horizon-locked, zoomed, optical-color-graded frame onto this.canvas
     * (or an arbitrary high-res capture canvas via renderHighResCapture).
     */
    renderFrame(sourceElem, srcW, srcH, opts) {
      const outW = opts.outW || this.canvas.width;
      const outH = opts.outH || this.canvas.height;
      if (this.canvas.width !== outW || this.canvas.height !== outH) {
        this.canvas.width = outW;
        this.canvas.height = outH;
      }

      const baseScale = opts.safeScale360 || Math.max(outW / srcW, outH / srcH);
      const digitalZoom = Math.max(1.0, opts.digitalZoomFactor || 1.0);
      const totalScale = baseScale * digitalZoom;
      const drawW = srcW * totalScale;
      const drawH = srcH * totalScale;

      const preset = opts.forceNeutral ? PRESETS[0] : this.getActivePreset();
      const p = preset.params;

      if (this.crossfadeAlpha > 0.005) {
        this.crossfadeAlpha = Math.max(0, this.crossfadeAlpha - 0.11);
      } else {
        this.crossfadeAlpha = 0;
      }

      if (this.gl) {
        const gl = this.gl;
        gl.viewport(0, 0, outW, outH);
        gl.useProgram(this.program);

        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.texCurrent);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sourceElem);
        gl.uniform1i(this.uniforms.u_tex, 0);

        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, this.texPrev);
        gl.uniform1i(this.uniforms.u_prevTex, 1);

        gl.uniform1f(this.uniforms.u_crossfade, this.crossfadeAlpha);
        gl.uniform2f(this.uniforms.u_outSize, outW, outH);
        gl.uniform2f(this.uniforms.u_drawSize, drawW, drawH);
        gl.uniform2f(this.uniforms.u_texelStep, 1.0 / Math.max(srcW, 1), 1.0 / Math.max(srcH, 1));
        gl.uniform2f(this.uniforms.u_eisOffset, (opts.eisX || 0) * outW, (opts.eisY || 0) * outH);
        gl.uniform1f(this.uniforms.u_phi, opts.counterRotateRad || 0);
        gl.uniform1f(this.uniforms.u_mirror, opts.mirrorFront ? 1.0 : 0.0);

        gl.uniform1f(this.uniforms.u_exposure, p.exposure);
        gl.uniform1f(this.uniforms.u_contrast, p.contrast);
        gl.uniform1f(this.uniforms.u_saturation, p.saturation);
        gl.uniform1f(this.uniforms.u_shadowToe, p.shadowToe);
        gl.uniform1f(this.uniforms.u_highlightRolloff, p.highlightRolloff);
        gl.uniform1f(this.uniforms.u_warmth, p.warmth);
        gl.uniform1f(this.uniforms.u_tint, p.tint);
        gl.uniform1f(this.uniforms.u_redBoost, p.redBoost);
        gl.uniform1f(this.uniforms.u_skyShift, p.skyShift);
        gl.uniform1f(this.uniforms.u_skinGold, p.skinGold);
        gl.uniform1f(this.uniforms.u_vignette, p.vignette);
        gl.uniform1f(this.uniforms.u_clarity, p.clarity);
        gl.uniform1f(this.uniforms.u_grain, p.grain);
        gl.uniform1f(this.uniforms.u_mono, p.mono);
        gl.uniform1f(this.uniforms.u_splitTeal, p.splitShadowTeal);
        this.frameCounter = (this.frameCounter + 1) % 10000;
        gl.uniform1f(this.uniforms.u_seed, this.frameCounter * 0.017);

        gl.drawArrays(gl.TRIANGLES, 0, 6);
        return;
      }

      // Fallback Canvas2D path
      const ctx = this.ctx2d;
      if (!ctx) return;
      ctx.save();
      if (p.mono) {
        ctx.filter = `grayscale(100%) contrast(${Math.round(p.contrast * 100)}%)`;
      } else {
        ctx.filter = `contrast(${Math.round(p.contrast * 100)}%) saturate(${Math.round(p.saturation * 100)}%)`;
      }
      ctx.translate(outW * 0.5 + (opts.eisX || 0) * outW, outH * 0.5 + (opts.eisY || 0) * outH);
      ctx.rotate(opts.counterRotateRad || 0);
      if (opts.mirrorFront) ctx.scale(-1, 1);
      ctx.drawImage(sourceElem, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
      ctx.restore();
    }

    /**
     * High-resolution full-sensor still capture with identical WebGL optical color science & 360° lock!
     */
    captureFullResolutionCanvas(sourceElem, srcW, srcH, opts) {
      const capCanvas = document.createElement('canvas');
      capCanvas.width = opts.outW;
      capCanvas.height = opts.outH;
      const capRenderer = new ColorScienceRenderer(capCanvas);
      capRenderer.setPreset(opts.forceNeutral ? 'natural' : this.presetId);
      capRenderer.renderFrame(sourceElem, srcW, srcH, opts);
      return capCanvas;
    }
  }

  global.HLColorScience = ColorScienceRenderer;
})(window);
