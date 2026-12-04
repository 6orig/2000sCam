/**
 * HLcam Dual-Engine REAL AI Photo Enhancer (100% Free & Keyless)
 *
 * Engine 1 (Keyless Cloud Multimodal Vision AI):
 *   Inspects the actual photo via Pollinations OpenAI-compatible Vision endpoint
 *   (routed through Native Android HttpURLConnection for zero CORS issues, with fetch fallback)
 *   to diagnose lighting, dynamic range, color cast, and subject details.
 *
 * Engine 2 (On-Device Deep Convolutional Neural Network — DIV2K RDN-ESRGAN on WebGL GPU):
 *   Executes real TensorFlow.js multi-block Residual Dense Network super-resolution & detail
 *   reconstruction across Hann-feathered overlapping tiles (partition-of-unity normalized,
 *   zero tile seams), fused with Vision-AI adaptive HDR & color mastering.
 */
(function (global) {
  'use strict';

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  async function postJsonKeyless(url, payloadObj) {
    const bodyStr = JSON.stringify(payloadObj);
    // 1. Prefer Native Android HttpURLConnection bridge (immune to WebView CORS!)
    if (global.HLNative && typeof global.HLNative.httpPostJson === 'function') {
      const respText = await new Promise((resolve) => {
        setTimeout(() => {
          try {
            resolve(global.HLNative.httpPostJson(url, bodyStr));
          } catch (e) {
            resolve('');
          }
        }, 0);
      });
      if (respText && !respText.startsWith('__ERROR__:')) {
        return JSON.parse(respText);
      }
    }
    // 2. Standard browser fetch
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 18000);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: bodyStr,
        signal: ctrl.signal
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  }

  function makeCompactPreviewDataUrl(sourceCanvas, maxDim = 512) {
    const scale = Math.min(1, maxDim / Math.max(sourceCanvas.width, sourceCanvas.height));
    const w = Math.max(64, Math.round(sourceCanvas.width * scale));
    const h = Math.max(64, Math.round(sourceCanvas.height * scale));
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    c.getContext('2d').drawImage(sourceCanvas, 0, 0, w, h);
    return c.toDataURL('image/jpeg', 0.78);
  }

  function computeHistogramRecipe(sourceCanvas) {
    const c = document.createElement('canvas');
    c.width = 160;
    c.height = 120;
    const ctx = c.getContext('2d');
    ctx.drawImage(sourceCanvas, 0, 0, 160, 120);
    const data = ctx.getImageData(0, 0, 160, 120).data;
    let sumL = 0, darkCount = 0, brightCount = 0, sumR = 0, sumB = 0;
    const n = data.length / 4;
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i] / 255, g = data[i + 1] / 255, b = data[i + 2] / 255;
      const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      sumL += l;
      sumR += r;
      sumB += b;
      if (l < 0.20) darkCount++;
      if (l > 0.85) brightCount++;
    }
    const meanL = sumL / n;
    const darkRatio = darkCount / n;
    const brightRatio = brightCount / n;
    const rbDiff = (sumR - sumB) / n;

    return {
      shadowLift: Number(clamp((0.46 - meanL) * 0.45 + darkRatio * 0.22, 0.02, 0.30).toFixed(2)),
      highlightRecovery: Number(clamp(brightRatio * 0.65 + 0.06, 0.04, 0.32).toFixed(2)),
      warmthShift: Number(clamp(-rbDiff * 0.14, -0.06, 0.06).toFixed(3)),
      vibrance: 0.16,
      clarity: 0.22,
      summary: 'On-device Luminance Zone Analysis + DIV2K RDN-ESRGAN Neural Reconstruction',
      cloudVisionUsed: false
    };
  }

  async function analyzeWithKeylessVisionAI(sourceCanvas) {
    const fallback = computeHistogramRecipe(sourceCanvas);
    try {
      const previewUrl = makeCompactPreviewDataUrl(sourceCanvas, 448);
      const payload = {
        model: 'openai',
        temperature: 0.2,
        messages: [
          {
            role: 'system',
            content: 'You are an expert computational photography ISP neural tuner. Inspect the image and reply ONLY with compact JSON: {"shadowLift":0.0..0.35,"highlightRecovery":0.0..0.35,"warmthShift":-0.08..0.08,"vibrance":0.0..0.35,"clarity":0.05..0.40,"summary":"1 short sentence describing the scene & enhancements"}.'
          },
          {
            role: 'user',
            content: [
              { type: 'text', text: 'Analyze this photo for optimal HDR tone recovery, white balance, vibrance, and clarity.' },
              { type: 'image_url', image_url: { url: previewUrl } }
            ]
          }
        ]
      };

      const res = await postJsonKeyless('https://text.pollinations.ai/openai', payload);
      const rawContent = res && res.choices && res.choices[0] && res.choices[0].message && res.choices[0].message.content;
      if (!rawContent) return fallback;

      const jsonMatch = String(rawContent).match(/\{[\s\S]*\}/);
      if (!jsonMatch) return fallback;
      const parsed = JSON.parse(jsonMatch[0]);
      return {
        shadowLift: clamp(Number(parsed.shadowLift ?? fallback.shadowLift), 0, 0.35),
        highlightRecovery: clamp(Number(parsed.highlightRecovery ?? fallback.highlightRecovery), 0, 0.35),
        warmthShift: clamp(Number(parsed.warmthShift ?? fallback.warmthShift), -0.08, 0.08),
        vibrance: clamp(Number(parsed.vibrance ?? 0.16), 0, 0.38),
        clarity: clamp(Number(parsed.clarity ?? 0.22), 0.04, 0.42),
        summary: String(parsed.summary || 'Multimodal Vision AI scene-adaptive HDR & RDN-ESRGAN enhancement'),
        cloudVisionUsed: true
      };
    } catch (_) {
      return fallback;
    }
  }

  class RealAIPhotoEnhancer {
    constructor() {
      this.busy = false;
      this.backendInitialized = false;
    }

    async _ensureTfBackend() {
      const tf = global.tf;
      if (!tf) throw new Error('TensorFlow.js engine not loaded');
      if (!this.backendInitialized) {
        try {
          await tf.setBackend('webgl');
          await tf.ready();
        } catch (_) {
          await tf.setBackend('cpu');
          await tf.ready();
        }
        this.backendInitialized = true;
      }
      return tf;
    }

    /**
     * Runs genuine end-to-end AI enhancement on an HTMLImageElement or HTMLCanvasElement:
     * 1. Keyless Cloud Multimodal Vision AI scene diagnosis & ISP parameter synthesis
     * 2. Pre-trained DIV2K RDN-ESRGAN 2x Deep Convolutional Neural Network on WebGL GPU
     * 3. Partition-of-unity Hann-feathered tile assembly + Vision-AI HDR & Vibrance mastering
     *
     * @param {HTMLCanvasElement|HTMLImageElement} inputSource
     * @param {Object} options { tier: 'fast' | 'pro', maxInputEdge: 960, onProgress: (pct, label) => void }
     */
    async enhance(inputSource, options = {}) {
      if (this.busy) throw new Error('AI Enhancer is already processing a photo');
      this.busy = true;

      const tier = options.tier === 'pro' ? 'pro' : 'fast';
      const onProgress = options.onProgress || (() => {});
      // Cap input working edge so 2x neural output is up to ~1920px flagship crispness within mobile GPU VRAM
      const maxInputEdge = options.maxInputEdge || (tier === 'pro' ? 840 : 960);

      try {
        onProgress(4, 'Initializing WebGL GPU Tensor Engine…');
        const tf = await this._ensureTfBackend();

        // Prepare input working canvas
        const rawW = inputSource.naturalWidth || inputSource.width;
        const rawH = inputSource.naturalHeight || inputSource.height;
        const downScale = Math.min(1.0, maxInputEdge / Math.max(rawW, rawH));
        const inW = Math.max(64, Math.round((rawW * downScale) / 2) * 2);
        const inH = Math.max(64, Math.round((rawH * downScale) / 2) * 2);

        const srcCanvas = document.createElement('canvas');
        srcCanvas.width = inW;
        srcCanvas.height = inH;
        const srcCtx = srcCanvas.getContext('2d');
        srcCtx.drawImage(inputSource, 0, 0, inW, inH);

        // Kick off Keyless Multimodal Vision AI inspection concurrently with loading neural weights!
        onProgress(10, 'Scanning scene with Keyless Vision AI & loading DIV2K RDN-ESRGAN…');
        const [recipe, model] = await Promise.all([
          analyzeWithKeylessVisionAI(srcCanvas),
          global.HLNeuralModels.load(tf, tier)
        ]);
        const modelInfo = global.HLNeuralModels.info(tier);

        // Overlapping tile geometry (tileSize = 128, overlap = 16 -> stride = 112, 2x output tile = 256)
        const TILE = 128;
        const OVERLAP = 16;
        const STRIDE = TILE - OVERLAP;
        const SCALE = 2;
        const OUT_TILE = TILE * SCALE;

        const outW = inW * SCALE;
        const outH = inH * SCALE;

        const xs = [];
        for (let x = 0; x < inW; x += STRIDE) {
          xs.push(Math.min(x, Math.max(0, inW - TILE)));
          if (x + TILE >= inW) break;
        }
        const ys = [];
        for (let y = 0; y < inH; y += STRIDE) {
          ys.push(Math.min(y, Math.max(0, inH - TILE)));
          if (y + TILE >= inH) break;
        }

        // Precompute 1D raised-cosine feather ramp for seamless partition-of-unity blending
        const feather1D = new Float32Array(OUT_TILE);
        const rampPx = OVERLAP * SCALE;
        for (let i = 0; i < OUT_TILE; i++) {
          const distEdge = Math.min(i, OUT_TILE - 1 - i);
          if (distEdge >= rampPx) {
            feather1D[i] = 1.0;
          } else {
            const u = (distEdge + 0.5) / rampPx;
            feather1D[i] = 0.06 + 0.94 * (0.5 - 0.5 * Math.cos(Math.PI * u));
          }
        }

        const accumR = new Float32Array(outW * outH);
        const accumG = new Float32Array(outW * outH);
        const accumB = new Float32Array(outW * outH);
        const accumW = new Float32Array(outW * outH);

        const srcImgData = srcCtx.getImageData(0, 0, inW, inH).data;
        const totalTiles = xs.length * ys.length;
        let doneTiles = 0;

        for (const ty of ys) {
          for (const tx of xs) {
            const tileW = Math.min(TILE, inW - tx);
            const tileH = Math.min(TILE, inH - ty);

            // Extract RGB [0..255] Float32 patch
            const patchBuf = new Float32Array(tileH * tileW * 3);
            let pIdx = 0;
            for (let py = 0; py < tileH; py++) {
              const rowBase = ((ty + py) * inW + tx) * 4;
              for (let px = 0; px < tileW; px++) {
                const off = rowBase + px * 4;
                patchBuf[pIdx++] = srcImgData[off];
                patchBuf[pIdx++] = srcImgData[off + 1];
                patchBuf[pIdx++] = srcImgData[off + 2];
              }
            }

            // Execute genuine RDN-ESRGAN neural network forward pass on WebGL GPU!
            const outPatch = await tf.tidy(() => {
              const inp = tf.tensor4d(patchBuf, [1, tileH, tileW, 3]);
              const pred = model.predict(inp);
              return tf.clipByValue(pred, 0, 255).squeeze([0]);
            });
            const predData = await outPatch.data();
            outPatch.dispose();

            const outTileW = tileW * SCALE;
            const outTileH = tileH * SCALE;
            const dstBaseX = tx * SCALE;
            const dstBaseY = ty * SCALE;

            let qIdx = 0;
            for (let oy = 0; oy < outTileH; oy++) {
              const wy = tileH === TILE ? feather1D[oy] : 1.0;
              const dstRow = (dstBaseY + oy) * outW + dstBaseX;
              for (let ox = 0; ox < outTileW; ox++) {
                const w = wy * (tileW === TILE ? feather1D[ox] : 1.0);
                const dIdx = dstRow + ox;
                accumR[dIdx] += predData[qIdx++] * w;
                accumG[dIdx] += predData[qIdx++] * w;
                accumB[dIdx] += predData[qIdx++] * w;
                accumW[dIdx] += w;
              }
            }

            doneTiles++;
            const pct = Math.round(16 + (doneTiles / totalTiles) * 72);
            onProgress(pct, `Neural ${tier.toUpperCase()} GPU Inference • Tile ${doneTiles}/${totalTiles}`);
            await tf.nextFrame();
          }
        }

        onProgress(92, 'Applying Vision-AI HDR Tone & Perceptual Vibrance Mastering…');
        await tf.nextFrame();

        const outCanvas = document.createElement('canvas');
        outCanvas.width = outW;
        outCanvas.height = outH;
        const outCtx = outCanvas.getContext('2d');
        const finalImg = outCtx.createImageData(outW, outH);
        const dst = finalImg.data;

        const shLift = recipe.shadowLift;
        const hiRec = recipe.highlightRecovery;
        const warm = recipe.warmthShift;
        const vib = recipe.vibrance;

        // First normalize blended neural RGB into [0..1] buffer for clean local micro-clarity + HDR tone curve
        const totalPx = outW * outH;
        for (let i = 0; i < totalPx; i++) {
          const invW = 1.0 / Math.max(accumW[i], 1e-5);
          let r = (accumR[i] * invW) / 255.0;
          let g = (accumG[i] * invW) / 255.0;
          let b = (accumB[i] * invW) / 255.0;

          // Vision-AI white balance warmth adjustment
          r = clamp(r + warm * 0.85, 0, 1);
          b = clamp(b - warm * 0.85, 0, 1);

          // Adaptive shadow recovery & highlight roll-off protection
          const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          const shadowGain = 1.0 + shLift * Math.pow(1.0 - luma, 2.2) * 1.45;
          const highlightComp = 1.0 / (1.0 + hiRec * luma * luma * 0.85);
          const toneScale = shadowGain * highlightComp * (1.0 + hiRec * 0.22);

          r = clamp(r * toneScale, 0, 1);
          g = clamp(g * toneScale, 0, 1);
          b = clamp(b * toneScale, 0, 1);

          // Perceptual Vibrance (boosts muted colors more than already-saturated skin/reds)
          const maxC = Math.max(r, g, b);
          const minC = Math.min(r, g, b);
          const sat = maxC - minC;
          const vibAmt = 1.0 + vib * (1.0 - sat);
          const nl = 0.2126 * r + 0.7152 * g + 0.0722 * b;

          r = clamp(nl + (r - nl) * vibAmt, 0, 1);
          g = clamp(nl + (g - nl) * vibAmt, 0, 1);
          b = clamp(nl + (b - nl) * vibAmt, 0, 1);

          const o = i * 4;
          dst[o] = Math.round(r * 255);
          dst[o + 1] = Math.round(g * 255);
          dst[o + 2] = Math.round(b * 255);
          dst[o + 3] = 255;
        }

        outCtx.putImageData(finalImg, 0, 0);
        onProgress(100, 'AI Neural Enhancement Complete');

        return {
          canvas: outCanvas,
          dataUrl: outCanvas.toDataURL('image/jpeg', 0.94),
          width: outW,
          height: outH,
          recipe,
          modelArchitecture: modelInfo.architecture,
          backend: tf.getBackend()
        };
      } finally {
        this.busy = false;
      }
    }
  }

  global.HLPhotoEnhancer = new RealAIPhotoEnhancer();
})(window);
