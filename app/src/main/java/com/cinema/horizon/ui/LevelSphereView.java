package com.cinema.horizon.ui;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RadialGradient;
import android.graphics.RectF;
import android.graphics.Shader;
import android.view.View;

import java.util.Locale;

/**
 * Permanent digital level: a glass sphere with a world-locked horizon ring,
 * pitch ladder, bubble and two-decimal readouts. Everything is drawn with the
 * solved frame state, so it shows the exact rotation the DSP is applying.
 */
public class LevelSphereView extends View {

    private final Paint fill = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint line = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint text = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint mono = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Path circle = new Path();
    private final RectF oval = new RectF();
    private final RectF arc = new RectF();

    private float roll;
    private float pitch;
    private float drift;
    private float velocity;
    private float thermal;
    private boolean engaged = true;
    private String modeLabel = "";
    private String lensLabel = "";
    private Shader bodyShader;
    private int shaderW = -1;
    private int shaderH = -1;

    public LevelSphereView(Context context) {
        super(context);
        setLayerType(LAYER_TYPE_HARDWARE, null);
        line.setStyle(Paint.Style.STROKE);
        text.setTextAlign(Paint.Align.CENTER);
        mono.setTextAlign(Paint.Align.CENTER);
        mono.setTypeface(android.graphics.Typeface.create("monospace", android.graphics.Typeface.NORMAL));
    }

    public void update(float rollDeg, float pitchDeg, float driftDeg, float velocityDeg,
                       boolean locked, float thermalLevel, String mode, String lens) {
        this.roll = rollDeg;
        this.pitch = pitchDeg;
        this.drift = driftDeg;
        this.velocity = velocityDeg;
        this.engaged = locked;
        this.thermal = thermalLevel;
        this.modeLabel = mode;
        this.lensLabel = lens;
        invalidate();
    }

    private float dp(float v) {
        return UiKit.dp(getContext(), v);
    }

    @Override
    protected void onDraw(Canvas canvas) {
        int w = getWidth();
        int h = getHeight();
        if (w == 0 || h == 0) return;
        float cx = w / 2f;
        float cy = h / 2f;
        float r = Math.min(w, h) / 2f - dp(16);

        if (bodyShader == null || w != shaderW || h != shaderH) {
            shaderW = w;
            shaderH = h;
            bodyShader = new RadialGradient(cx - r * 0.32f, cy - r * 0.38f, r * 1.5f,
                    new int[]{0x2EFFFFFF, 0x12FFFFFF, 0x06FFFFFF, 0x00000000},
                    new float[]{0f, 0.45f, 0.8f, 1f}, Shader.TileMode.CLAMP);
        }

        // --- sphere body ---
        fill.setShader(bodyShader);
        canvas.drawCircle(cx, cy, r, fill);
        fill.setShader(null);

        circle.reset();
        circle.addCircle(cx, cy, r, Path.Direction.CW);
        canvas.save();
        canvas.clipPath(circle);

        int saved = canvas.save();
        canvas.rotate(drift, cx, cy);
        float pitchShift = Math.max(-1f, Math.min(1f, pitch / 55f)) * r * 0.55f;
        canvas.translate(0, pitchShift);

        // latitude wireframe
        line.setColor(0x1FFFFFFF);
        line.setStrokeWidth(dp(0.8f));
        for (float t = -0.82f; t <= 0.83f; t += 0.27f) {
            float y = cy + t * r;
            float halfW = r * (float) Math.sqrt(Math.max(0.02f, 1f - t * t));
            oval.set(cx - halfW, y - halfW * 0.16f, cx + halfW, y + halfW * 0.16f);
            canvas.drawOval(oval, line);
        }
        // meridian wireframe
        for (float m = 0.32f; m <= 1.0f; m += 0.34f) {
            oval.set(cx - r * m, cy - r, cx + r * m, cy + r);
            canvas.drawOval(oval, line);
        }

        // --- world horizon ---
        line.setColor(engaged ? 0xF27BE0C8 : 0xE6FFC25C);
        line.setStrokeWidth(dp(1.9f));
        canvas.drawLine(cx - r, cy, cx + r, cy, line);

        // graduations
        line.setStrokeWidth(dp(1f));
        line.setColor(0x66FFFFFF);
        for (int deg = -90; deg <= 90; deg += 5) {
            float x = cx + (r * deg / 90f);
            float len = (deg % 15 == 0) ? dp(7) : dp(3.5f);
            canvas.drawLine(x, cy - len, x, cy + len, line);
        }
        // roll pointer
        fill.setColor(engaged ? 0xFF7BE0C8 : 0xFFFFC25C);
        Path pointer = new Path();
        pointer.moveTo(cx - r, cy);
        pointer.lineTo(cx - r + dp(10), cy - dp(6));
        pointer.lineTo(cx - r + dp(10), cy + dp(6));
        pointer.close();
        canvas.drawPath(pointer, fill);
        pointer.reset();
        pointer.moveTo(cx + r, cy);
        pointer.lineTo(cx + r - dp(10), cy - dp(6));
        pointer.lineTo(cx + r - dp(10), cy + dp(6));
        pointer.close();
        canvas.drawPath(pointer, fill);

        canvas.restoreToCount(saved);

        // fixed camera-axis reference (what the sensor sees, before lock)
        line.setColor(0x33FF6B6B);
        line.setStrokeWidth(dp(0.9f));
        float refY = cy + pitchShift * 0f; // rendered level, for contrast
        canvas.drawLine(cx - r * 0.9f, refY, cx + r * 0.9f, refY, line);

        // pitch ladder
        line.setStrokeWidth(dp(0.8f));
        for (int p = -30; p <= 30; p += 10) {
            float y = cy + (p / 55f) * r * 0.55f;
            float half = dp(p % 30 == 0 ? 12 : 7);
            line.setColor(p == 0 ? 0x00FFFFFF : 0x40FFFFFF);
            canvas.drawLine(cx + r * 0.82f - half, y, cx + r * 0.82f + half, y, line);
        }
        canvas.restoreToCount(saved);

        // rim
        line.setColor(0x40FFFFFF);
        line.setStrokeWidth(dp(1.1f));
        canvas.drawCircle(cx, cy, r, line);
        line.setColor(0x14FFFFFF);
        line.setStrokeWidth(dp(3f));
        canvas.drawCircle(cx, cy, r - dp(1.5f), line);

        // --- bubble (roll + pitch) ---
        float bx = cx + Math.max(-1f, Math.min(1f, roll / 45f)) * r * 0.62f;
        float by = cy + Math.max(-1f, Math.min(1f, pitch / 45f)) * r * 0.40f;
        fill.setColor(0x0AFFFFFF);
        canvas.drawCircle(bx, by, dp(9), fill);
        line.setColor(engaged ? 0xD97BE0C8 : 0xCCFFC25C);
        line.setStrokeWidth(dp(1.6f));
        canvas.drawCircle(bx, by, dp(9), line);
        fill.setColor(engaged ? 0x557BE0C8 : 0x55FFC25C);
        canvas.drawCircle(bx, by, dp(4.5f), fill);

        // --- reticle ---
        line.setColor(0x99FFFFFF);
        line.setStrokeWidth(dp(1.2f));
        canvas.drawLine(cx - dp(16), cy, cx - dp(5), cy, line);
        canvas.drawLine(cx + dp(5), cy, cx + dp(16), cy, line);
        canvas.drawCircle(cx, cy, dp(1.8f), fill);

        // --- lock ring ---
        arc.set(cx - r - dp(7), cy - r - dp(7), cx + r + dp(7), cy + r + dp(7));
        line.setStrokeWidth(dp(2.2f));
        line.setColor(engaged ? 0xCC7BE0C8 : 0x99FFC25C);
        float sweep = engaged ? 360f : Math.max(40f, 360f - Math.abs(drift) * 12f);
        canvas.drawArc(arc, -90f, sweep, false, line);
        line.setStrokeWidth(dp(7f));
        line.setColor(engaged ? 0x147BE0C8 : 0x10FFC25C);
        canvas.drawArc(arc, -90f, sweep, false, line);

        // --- readouts ---
        mono.setColor(0xF2FFFFFF);
        mono.setTextSize(dp(23));
        String rollText = String.format(Locale.US, "%+.2f°", roll);
        canvas.drawText(rollText, cx, cy - r - dp(22), mono);

        text.setColor(0x8CFFFFFF);
        text.setTextSize(dp(8.5f));
        text.setLetterSpacing(0.16f);
        canvas.drawText(engaged ? "horizon locked" : "recovering", cx, cy - r - dp(33), text);

        mono.setColor(0xB3FFFFFF);
        mono.setTextSize(dp(10.5f));
        canvas.drawText(String.format(Locale.US, "P %+.1f°", pitch), cx - r * 0.45f, cy + r + dp(16), mono);
        mono.setColor(0x8CFFFFFF);
        canvas.drawText(String.format(Locale.US, "ω %+.0f°/s", velocity), cx + r * 0.45f, cy + r + dp(16), mono);

        // --- drift bar ---
        float barW = r * 1.35f;
        float barY = cy + r + dp(30);
        float frac = Math.max(-1f, Math.min(1f, drift / 2.5f));
        line.setColor(0x26FFFFFF);
        line.setStrokeWidth(dp(2f));
        canvas.drawLine(cx - barW / 2, barY, cx + barW / 2, barY, line);
        line.setColor(0x66FFFFFF);
        canvas.drawLine(cx - dp(1), barY - dp(3), cx - dp(1), barY + dp(3), line);
        fill.setColor(Math.abs(drift) < 0.35f ? 0xFF7BE0C8 : 0xFFFF9F5C);
        float markerX = cx + frac * barW / 2;
        canvas.drawCircle(markerX, barY, dp(2.6f), fill);

        // status strip under the sphere
        text.setColor(0x73FFFFFF);
        text.setTextSize(dp(8f));
        String status = modeLabel + (lensLabel.isEmpty() ? "" : "  ·  " + lensLabel);
        canvas.drawText(status, cx, barY + dp(16), text);
    }
}
