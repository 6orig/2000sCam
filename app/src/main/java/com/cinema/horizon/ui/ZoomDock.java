package com.cinema.horizon.ui;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.RadialGradient;
import android.graphics.RectF;
import android.graphics.Shader;
import android.view.MotionEvent;
import android.view.View;

import java.util.Locale;

/** Logarithmic zoom rail with optical-lens detents and the telephoto hand-off band. */
public class ZoomDock extends View {

    public interface Listener {
        void onZoom(float zoom, boolean settled);
    }

    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint line = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint text = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RectF rail = new RectF();

    private float min = 0.6f;
    private float max = 6f;
    private float tele = 2.6f;
    private float value = 2.5f;
    private float lensWide = 1f;
    private float lensUltra = 0.6f;
    private Listener listener;

    public ZoomDock(Context context) {
        super(context);
        line.setStyle(Paint.Style.STROKE);
        text.setTextAlign(Paint.Align.CENTER);
        text.setTypeface(android.graphics.Typeface.create("monospace", android.graphics.Typeface.NORMAL));
        text.setLetterSpacing(0.05f);
    }

    public void setListener(Listener l) {
        listener = l;
    }

    public void configure(float minZoom, float maxZoom, float teleThreshold,
                          float ultraRatio, float wideRatio) {
        min = minZoom;
        max = Math.max(maxZoom, minZoom + 0.1f);
        tele = teleThreshold;
        lensUltra = ultraRatio;
        lensWide = wideRatio;
        invalidate();
    }

    public void setValue(float v) {
        float clamped = Math.max(min, Math.min(max, v));
        if (Math.abs(clamped - value) > 0.0005f) {
            value = clamped;
            invalidate();
        }
    }

    public float getValue() {
        return value;
    }

    private float dp(float v) {
        return UiKit.dp(getContext(), v);
    }

    private float ratioOf(float zoom) {
        return (float) (Math.log(Math.max(0.01f, zoom) / min) / Math.log(max / min));
    }

    private float zoomOf(float ratio) {
        return (float) (min * Math.pow(max / min, Math.max(0f, Math.min(1f, ratio))));
    }

    @Override
    protected void onDraw(Canvas canvas) {
        int w = getWidth();
        int h = getHeight();
        if (w == 0 || h == 0) return;

        float inset = dp(18);
        float railY = h * 0.58f;
        rail.set(inset, railY - dp(2.2f), w - inset, railY + dp(2.2f));

        // rail
        paint.setStyle(Paint.Style.FILL);
        paint.setColor(0x22FFFFFF);
        canvas.drawRoundRect(rail, dp(4), dp(4), paint);

        float teleRatio = ratioOf(tele);
        if (max >= tele) {
            float x = inset + (w - 2 * inset) * teleRatio;
            paint.setColor(0x1AFFC25C);
            canvas.drawRoundRect(x, railY - dp(9), w - inset, railY + dp(9), dp(6), dp(6), paint);
        }

        // filled
        float valueRatio = ratioOf(value);
        float vx = inset + (w - 2 * inset) * valueRatio;
        paint.setShader(new LinearGradient(inset, 0, w - inset, 0,
                0xFF7BE0C8, 0xFFFFC25C, Shader.TileMode.CLAMP));
        canvas.drawRoundRect(inset, railY - dp(2.2f), Math.max(vx, inset + dp(3)), railY + dp(2.2f), dp(4), dp(4), paint);
        paint.setShader(null);

        // lens detents
        for (float z : new float[]{lensUltra, lensWide, tele, max}) {
            if (z < min - 0.001f || z > max + 0.001f) continue;
            float x = inset + (w - 2 * inset) * ratioOf(z);
            line.setColor(0x66FFFFFF);
            line.setStrokeWidth(dp(1f));
            canvas.drawLine(x, railY - dp(7), x, railY + dp(7), line);
            text.setColor(0x8CFFFFFF);
            text.setTextSize(dp(8.5f));
            String lbl = z >= max - 0.001f
                    ? String.format(Locale.US, "%.0f×", z)
                    : String.format(Locale.US, "%.1f×", z);
            canvas.drawText(lbl, x, h - dp(6), text);
        }

        // knob
        paint.setShader(new RadialGradient(vx, railY - dp(3), dp(22),
                new int[]{0x88FFFFFF, 0x22FFFFFF, 0x00FFFFFF}, null, Shader.TileMode.CLAMP));
        canvas.drawCircle(vx, railY, dp(17), paint);
        paint.setShader(null);
        paint.setColor(0xFFF8FFFC);
        canvas.drawCircle(vx, railY, dp(7.5f), paint);
        paint.setColor(0x557BE0C8);
        canvas.drawCircle(vx, railY, dp(11f), paint);

        // value bubble
        String label = String.format(Locale.US, "%.1f×", value);
        text.setColor(0xFFFFFFFF);
        text.setTextSize(dp(12));
        canvas.drawText(label, vx, railY - dp(14), text);

        text.setColor(0x66FFFFFF);
        text.setTextSize(dp(8));
        canvas.drawText(value >= tele ? "TELEPHOTO" : value < 0.95f ? "ULTRA-WIDE" : "MAIN",
                w - inset, railY - dp(16), text);
    }

    @Override
    public boolean onTouchEvent(MotionEvent event) {
        switch (event.getActionMasked()) {
            case MotionEvent.ACTION_DOWN:
            case MotionEvent.ACTION_MOVE: {
                float inset = dp(18);
                float t = (event.getX() - inset) / Math.max(1f, getWidth() - 2 * inset);
                float z = zoomOf(t);
                if (Math.abs(z - value) > 0.001f) {
                    value = Math.max(min, Math.min(max, z));
                    invalidate();
                    if (listener != null) listener.onZoom(value, false);
                }
                return true;
            }
            case MotionEvent.ACTION_UP:
            case MotionEvent.ACTION_CANCEL:
                if (listener != null) listener.onZoom(value, true);
                return true;
            default:
                return super.onTouchEvent(event);
        }
    }
}
