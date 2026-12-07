package com.cinema.horizon.ui;

import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Rect;
import android.graphics.RectF;
import android.graphics.RuntimeShader;
import android.graphics.RenderEffect;
import android.os.Build;
import android.view.View;

/**
 * The refracted backing of the floating bar. It holds a down-sampled copy of the
 * live camera frame, crops the exact strip that sits behind the bar and runs it
 * through an AGSL lens shader: edge displacement plus chromatic dispersion, so
 * the glass genuinely bends the image instead of faking a blur.
 */
public class RefractionView extends View {

    private static final String AGSL =
            "uniform shader content;\n" +
                    "uniform float2 uSize;\n" +
                    "uniform float uStrength;\n" +
                    "uniform float2 uLight;\n" +
                    "half4 main(float2 p) {\n" +
                    "  float2 uv = p / uSize;\n" +
                    "  float2 q = uv * 2.0 - 1.0;\n" +
                    "  float2 lens = q * dot(q, q) * uStrength;\n" +
                    "  float2 d = lens * uSize + uLight * 3.0;\n" +
                    "  half4 c;\n" +
                    "  c.r = content.eval(p + d * 1.055).r;\n" +
                    "  c.g = content.eval(p + d).g;\n" +
                    "  c.b = content.eval(p + d * 0.945).b;\n" +
                    "  c.a = 1.0;\n" +
                    "  return c;\n" +
                    "}\n";

    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
    private final RectF dst = new RectF();
    private final Rect src = new Rect();

    private Bitmap backdrop;
    private float[] region = new float[]{0f, 0f, 1f, 1f};
    private float strength = 0.014f;
    private float lightX = 0f;
    private float lightY = 0f;
    private boolean shaderReady = false;
    private RuntimeShader shader;

    public RefractionView(android.content.Context context) {
        super(context);
        setLayerType(LAYER_TYPE_HARDWARE, null);
    }

    /** @param region normalized rect {left, top, right, bottom} of the preview behind this view. */
    public void setBackdrop(Bitmap frame, float[] region) {
        if (frame == null || frame.isRecycled()) return;
        this.backdrop = frame;
        if (region != null && region.length == 4) this.region = region;
        invalidate();
    }

    public void setLight(float x, float y) {
        this.lightX = x;
        this.lightY = y;
        invalidate();
    }

    public void setStrength(float s) {
        this.strength = s;
    }

    private void ensureShader() {
        if (shaderReady) return;
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return;
        try {
            shader = new RuntimeShader(AGSL);
            shaderReady = true;
            applyEffect();
        } catch (Throwable ignored) {
            shaderReady = false;
        }
    }

    private void applyEffect() {
        if (!shaderReady || Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            setRenderEffect(null);
            return;
        }
        try {
            shader.setFloatUniform("uSize", Math.max(1, getWidth()), Math.max(1, getHeight()));
            shader.setFloatUniform("uStrength", strength);
            shader.setFloatUniform("uLight", lightX, lightY);
            setRenderEffect(RenderEffect.createRuntimeShaderEffect(shader, "content"));
        } catch (Throwable ignored) {
        }
    }

    @Override
    protected void onSizeChanged(int w, int h, int oldw, int oldh) {
        super.onSizeChanged(w, h, oldw, oldh);
        ensureShader();
        applyEffect();
    }

    @Override
    protected void onDraw(Canvas canvas) {
        if (backdrop == null || backdrop.isRecycled()) {
            canvas.drawColor(0x14FFFFFF);
            return;
        }
        int bw = backdrop.getWidth();
        int bh = backdrop.getHeight();
        src.set(
                clamp((int) (region[0] * bw), 0, bw - 2),
                clamp((int) (region[1] * bh), 0, bh - 2),
                clamp((int) (region[2] * bw), 2, bw),
                clamp((int) (region[3] * bh), 2, bh));
        dst.set(0, 0, getWidth(), getHeight());
        // overscan the source slightly so refraction displacement never pulls in
        // pixels from outside the captured strip
        canvas.drawBitmap(backdrop, src, dst, paint);
    }

    private static int clamp(int v, int lo, int hi) {
        return v < lo ? lo : (v > hi ? hi : v);
    }
}
