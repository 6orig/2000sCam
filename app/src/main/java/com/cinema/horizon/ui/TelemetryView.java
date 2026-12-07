package com.cinema.horizon.ui;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.graphics.Shader;
import android.view.View;

import com.cinema.horizon.stabil.Telemetry;

import java.util.Locale;

/** Velocity traces, drift trace and the thermal throttle strip. */
public class TelemetryView extends View {

    private static final int N = 300;

    private final Telemetry telemetry;
    private final float[] rollVel = new float[N];
    private final float[] pitchVel = new float[N];
    private final float[] drift = new float[N];
    private final float[] thermalSeries = new float[N];
    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint stroke = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint text = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Path path = new Path();
    private final RectF box = new RectF();

    private int count;
    private float thermal;
    private float peakRoll;
    private float worstDrift;

    public TelemetryView(Context context, Telemetry telemetry) {
        super(context);
        this.telemetry = telemetry;
        stroke.setStyle(Paint.Style.STROKE);
        stroke.setStrokeWidth(UiKit.dp(context, 1.2f));
        text.setTextSize(UiKit.dp(context, 8f));
        text.setLetterSpacing(0.08f);
        setBackground(null);
    }

    public void refresh() {
        count = telemetry.copySeries(rollVel, pitchVel, drift, thermalSeries, N);
        peakRoll = telemetry.peakRollVelocity();
        worstDrift = telemetry.worstDriftDeg();
        thermal = count > 0 ? thermalSeries[count - 1] : 0f;
        invalidate();
    }

    @Override
    protected void onDraw(Canvas canvas) {
        float w = getWidth();
        float h = getHeight();
        if (w == 0 || h == 0) return;

        box.set(0, 0, w, h);
        paint.setStyle(Paint.Style.FILL);
        paint.setShader(new LinearGradient(0, 0, 0, h, 0x1A000000, 0x44000000, Shader.TileMode.CLAMP));
        canvas.drawRoundRect(box, UiKit.dp(getContext(), 14), UiKit.dp(getContext(), 14), paint);
        paint.setShader(null);

        float pad = UiKit.dp(getContext(), 10);
        float chartTop = pad + UiKit.dp(getContext(), 10);
        float chartBottom = h - pad - UiKit.dp(getContext(), 16);
        float chartLeft = pad;
        float chartRight = w - pad;

        // grid
        stroke.setColor(0x14FFFFFF);
        stroke.setStrokeWidth(UiKit.dp(getContext(), 0.8f));
        for (int i = 0; i <= 4; i++) {
            float y = chartTop + (chartBottom - chartTop) * i / 4f;
            canvas.drawLine(chartLeft, y, chartRight, y, stroke);
        }
        // zero line
        stroke.setColor(0x2EFFFFFF);
        float zeroY = (chartTop + chartBottom) / 2f;
        canvas.drawLine(chartLeft, zeroY, chartRight, zeroY, stroke);

        // thermal backdrop
        paint.setStyle(Paint.Style.FILL);
        paint.setColor(thermalColor(thermal, 0x22));
        canvas.drawRect(chartLeft, chartBottom + UiKit.dp(getContext(), 4),
                chartLeft + (chartRight - chartLeft) * Math.min(1f, thermal), chartBottom + UiKit.dp(getContext(), 7), paint);

        if (count > 2) {
            drawSeries(canvas, rollVel, 0xE67BE0C8, chartLeft, chartRight, chartTop, chartBottom, 240f);
            drawSeries(canvas, pitchVel, 0xB3FF9BD2, chartLeft, chartRight, chartTop, chartBottom, 240f);
            drawSeries(canvas, drift, 0xE6FFC25C, chartLeft, chartRight, chartTop, chartBottom, 3f);
        }

        text.setColor(0x99FFFFFF);
        text.setTextAlign(Paint.Align.LEFT);
        canvas.drawText("ROTATIONAL VELOCITY  ω", chartLeft + UiKit.dp(getContext(), 2),
                pad + UiKit.dp(getContext(), 6), text);
        text.setColor(0x99FFFFFF);
        text.setTextAlign(Paint.Align.RIGHT);
        canvas.drawText(String.format(Locale.US, "PEAK %.0f°/s   DRIFT %.2f°   THERMAL %.0f%%",
                peakRoll, worstDrift, thermal * 100f), chartRight, pad + UiKit.dp(getContext(), 6), text);
    }

    private void drawSeries(Canvas canvas, float[] data, int color, float left, float right,
                            float top, float bottom, float fullScale) {
        path.reset();
        float mid = (top + bottom) / 2f;
        float half = (bottom - top) / 2f;
        for (int i = 0; i < count; i++) {
            float x = left + (right - left) * i / (float) (N - 1);
            float v = Math.max(-1f, Math.min(1f, data[i] / fullScale));
            float y = mid - v * half * 0.92f;
            if (i == 0) path.moveTo(x, y);
            else path.lineTo(x, y);
        }
        stroke.setColor(color);
        stroke.setStrokeWidth(UiKit.dp(getContext(), 1.3f));
        stroke.setShader(null);
        canvas.drawPath(path, stroke);
    }

    private int thermalColor(float level, int alpha) {
        int base = level < 0.33f ? 0x7BE0C8 : level < 0.66f ? 0xFFC25C : 0xFF6B6B;
        return (base & 0x00FFFFFF) | (alpha << 24);
    }
}
