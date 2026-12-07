/**
 * HLcam gyro electronic image stabilization (EIS).
 * Integrates the gyroscope (pitch/yaw) into a camera path, low-passes it into a smooth path, and shifts the frame
 * by the difference (the hand shake). A small crop hides the borders. Also reports the motion-blur direction/length
 * so the shader can deblur along it. Roll is NOT touched here: the horizon lock engine owns it.
 */
(function (g) {
  'use strict';
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  let angX = 0, angY = 0, smX = 0, smY = 0, biasX = 0, biasY = 0, last = 0;

  g.HLStabilizer = {
    update(nowMs, he, outW, outH, zoom) {
      const fx = (g.HLFx && g.HLFx.d) || {};
      const dt = clamp((nowMs - (last || nowMs)) / 1000, 0.001, 0.08);
      last = nowMs;
      const wx = he.rawWx || 0;   // rad/s around device X (pitch)
      const wy = he.rawWy || 0;   // rad/s around device Y (yaw)
      const f = 0.5 * outW / Math.tan((68 * Math.PI / 180) / 2) * Math.max(1, zoom || 1);

      if (Math.hypot(wx, wy) < 0.06) {           // nearly still: learn gyro bias
        biasX += (wx - biasX) * dt * 0.5;
        biasY += (wy - biasY) * dt * 0.5;
      }
      const ax = wx - biasX, ay = wy - biasY;
      angX += ax * dt; angY += ay * dt;
      const s = clamp(fx.stabStrength == null ? 0.6 : fx.stabStrength, 0, 1);
      const tau = 0.12 + 0.75 * s;
      const k = 1 - Math.exp(-dt / tau);
      smX += (angX - smX) * k; smY += (angY - smY) * k;
      if (Math.abs(smX) > 6 || Math.abs(smY) > 6) { angX -= smX; angY -= smY; smX = 0; smY = 0; }

      const blurLen = Math.min(14, f * Math.hypot(ax, ay) / 60);  // px smeared during a 1/60 s exposure
      const blurAng = Math.atan2(ax, ay);
      const out = { x: 0, y: 0, crop: 1, mx: Math.sin(blurAng) * blurLen, my: Math.cos(blurAng) * blurLen };
      if (!fx.stab) return out;

      const m = 0.04 + 0.10 * s;
      const sign = fx.stabInvert ? -1 : 1;
      const px = clamp(-sign * f * Math.tan(angY - smY), -m * outW, m * outW);
      const py = clamp(-sign * f * Math.tan(angX - smX), -m * outH, m * outH);
      out.x = px / outW;
      out.y = py / outH;
      out.crop = 1 / (1 - 2 * m);
      return out;
    }
  };
})(window);
