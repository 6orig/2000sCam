package com.cinema.horizon.ui;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.ColorFilter;
import android.graphics.LinearGradient;
import android.graphics.Outline;
import android.graphics.Paint;
import android.graphics.PixelFormat;
import android.graphics.RadialGradient;
import android.graphics.Rect;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.drawable.Drawable;
import android.view.Gravity;
import android.view.View;
import android.view.ViewOutlineProvider;
import android.widget.FrameLayout;
import android.widget.LinearLayout;

/**
 * Floating bar built from three real layers:
 *   1. refracted live camera strip (RefractionView, AGSL lens displacement)
 *   2. content
 *   3. glass finish drawn as the foreground: volumetric tint, specular dome,
 *      chromatic rim, inner shadow and a light bloom that tracks device tilt.
 */
public class LiquidGlassBar extends FrameLayout {

    private final RefractionView refraction;
    private final LinearLayout content;
    private final GlassForeground finish;
    private float cornerRadius;
    private float lightX = 0.32f;
    private float lightY = 0.06f;

    public LiquidGlassBar(Context context) {
        super(context);
        cornerRadius = UiKit.dp(context, 34);
        setWillNotDraw(true);
        setClipToOutline(true);
        setOutlineProvider(new ViewOutlineProvider() {
            @Override
            public void getOutline(View view, Outline outline) {
                outline.setRoundRect(0, 0, view.getWidth(), view.getHeight(), cornerRadius);
            }
        });

        refraction = new RefractionView(context);
        addView(refraction, new LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT));

        content = new LinearLayout(context);
        content.setOrientation(LinearLayout.HORIZONTAL);
        content.setGravity(Gravity.CENTER_VERTICAL);
        int padH = UiKit.dp(context, 12);
        int padV = UiKit.dp(context, 9);
        content.setPadding(padH, padV, padH, padV);
        addView(content, new LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT));

        finish = new GlassForeground(cornerRadius);
        setForeground(finish);
    }

    public LinearLayout content() {
        return content;
    }

    public void setCornerRadius(float px) {
        this.cornerRadius = px;
        finish.setRadius(px);
        invalidateOutline();
        setClipToOutline(true);
    }

    public void setBackdrop(Bitmap frame, float[] region) {
        refraction.setBackdrop(frame, region);
    }

    /** Light direction in view space, driven by the horizon solver. */
    public void setLight(float x, float y) {
        this.lightX = 0.5f + Math.max(-1f, Math.min(1f, x)) * 0.45f;
        this.lightY = 0.5f + Math.max(-1f, Math.min(1f, y)) * 0.45f;
        finish.setLight(lightX, lightY);
        refraction.setLight((lightX - 0.5f) * 0.6f, (lightY - 0.5f) * 0.6f);
        invalidate();
    }

    @Override
    protected void onSizeChanged(int w, int h, int oldw, int oldh) {
        super.onSizeChanged(w, h, oldw, oldh);
        finish.setBounds(0, 0, w, h);
    }

    @Override
    protected void dispatchDraw(Canvas canvas) {
        finish.setBounds(0, 0, getWidth(), getHeight());
        super.dispatchDraw(canvas);
    }

    /** Foreground pass: tint, specular, rim, bloom. */
    private static final class GlassForeground extends Drawable {

        private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final RectF rect = new RectF();
        private float radius;
        private float lightX = 0.5f;
        private float lightY = 0.5f;
        private LinearGradient tint;
        private LinearGradient spec;
        private LinearGradient shade;
        private LinearGradient rim;
        private RadialGradient bloom;
        private int lastW = -1;
        private int lastH = -1;
        private float lastLx = -1f;
        private float lastLy = -1f;

        GlassForeground(float radius) {
            this.radius = radius;
            paint.setStyle(Paint.Style.FILL);
        }

        void setRadius(float r) {
            radius = r;
            lastW = -1;
        }

        void setLight(float x, float y) {
            lightX = x;
            lightY = y;
            if (Math.abs(x - lastLx) > 0.004f || Math.abs(y - lastLy) > 0.004f) {
                lastW = -1;
            }
        }

        private void rebuild(int w, int h) {
            lastW = w;
            lastH = h;
            lastLx = lightX;
            lastLy = lightY;
            tint = new LinearGradient(0, 0, 0, h,
                    new int[]{0x33FFFFFF, 0x1AFFFFFF, 0x0DFFFFFF},
                    new float[]{0f, 0.45f, 1f}, Shader.TileMode.CLAMP);
            spec = new LinearGradient(w * 0.1f, 0, w * 0.75f, h * 0.9f,
                    new int[]{0x66FFFFFF, 0x1FFFFFFF, 0x00FFFFFF},
                    new float[]{0f, 0.35f, 1f}, Shader.TileMode.CLAMP);
            shade = new LinearGradient(0, h, 0, h * 0.45f,
                    new int[]{0x40000000, 0x0A000000, 0x00000000},
                    new float[]{0f, 0.6f, 1f}, Shader.TileMode.CLAMP);
            rim = new LinearGradient(0, 0, w, h,
                    new int[]{0xCCFFFFFF, 0x40FFFFFF, 0x14000000, 0x33FFFFFF},
                    new float[]{0f, 0.4f, 0.8f, 1f}, Shader.TileMode.CLAMP);
            bloom = new RadialGradient(w * lightX, h * lightY, Math.max(w, h) * 0.75f,
                    new int[]{0x40FFFFFF, 0x14FFFFFF, 0x00000000},
                    new float[]{0f, 0.4f, 1f}, Shader.TileMode.CLAMP);
        }

        @Override
        public void draw(Canvas canvas) {
            Rect b = getBounds();
            int w = b.width();
            int h = b.height();
            if (w <= 0 || h <= 0) return;
            if (w != lastW || h != lastH) rebuild(w, h);
            float pad = Math.max(1f, h * 0.004f);
            rect.set(b.left + pad, b.top + pad, b.right - pad, b.bottom - pad);

            paint.setStyle(Paint.Style.FILL);
            paint.setShader(tint);
            canvas.drawRoundRect(rect, radius, radius, paint);

            paint.setShader(bloom);
            canvas.drawRoundRect(rect, radius, radius, paint);

            paint.setShader(spec);
            canvas.drawRoundRect(rect, radius, radius, paint);

            paint.setShader(shade);
            canvas.drawRoundRect(rect, radius, radius, paint);

            // chromatic rim: bright, thin, slightly dispersive
            paint.setStyle(Paint.Style.STROKE);
            paint.setStrokeWidth(Math.max(1f, h * 0.012f));
            paint.setShader(rim);
            canvas.drawRoundRect(rect, radius, radius, paint);
            paint.setStrokeWidth(Math.max(1f, h * 0.004f));
            paint.setAlpha(90);
            RectF inner = new RectF(rect);
            inner.inset(h * 0.018f, h * 0.018f);
            canvas.drawRoundRect(inner, radius, radius, paint);
            paint.setAlpha(255);

            // top bevel highlight
            paint.setStyle(Paint.Style.FILL);
            paint.setShader(new LinearGradient(0, rect.top, 0, rect.top + h * 0.18f,
                    0x55FFFFFF, 0x00FFFFFF, Shader.TileMode.CLAMP));
            canvas.drawRoundRect(rect, radius, radius, paint);
            paint.setShader(null);
        }

        @Override
        public void setAlpha(int alpha) {
            paint.setAlpha(alpha);
        }

        @Override
        public void setColorFilter(ColorFilter colorFilter) {
            paint.setColorFilter(colorFilter);
        }

        @Override
        public int getOpacity() {
            return PixelFormat.TRANSLUCENT;
        }
    }
}
