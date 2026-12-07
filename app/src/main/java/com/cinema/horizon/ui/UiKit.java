package com.cinema.horizon.ui;

import android.content.Context;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.widget.LinearLayout;
import android.widget.TextView;

/** Tiny styling helpers so the whole HUD stays consistent. */
public final class UiKit {

    public static final int INK = 0xF0FFFFFF;
    public static final int INK_DIM = 0x8CFFFFFF;
    public static final int ACCENT = 0xFF7BE0C8;
    public static final int WARN = 0xFFFFC25C;
    public static final int DANGER = 0xFFFF6B6B;
    public static final int GLASS_TINT = 0x1FFFFFFF;

    private UiKit() {
    }

    public static int dp(Context c, float v) {
        return Math.round(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v,
                c.getResources().getDisplayMetrics()));
    }

    public static TextView label(Context c, String text, float sp, int color) {
        TextView tv = new TextView(c);
        tv.setText(text);
        tv.setTextColor(color);
        tv.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        tv.setIncludeFontPadding(false);
        tv.setTypeface(android.graphics.Typeface.create("sans-serif-light", android.graphics.Typeface.NORMAL));
        return tv;
    }

    public static TextView mono(Context c, String text, float sp, int color) {
        TextView tv = label(c, text, sp, color);
        tv.setTypeface(android.graphics.Typeface.create("monospace", android.graphics.Typeface.NORMAL));
        tv.setLetterSpacing(0.04f);
        return tv;
    }

    public static TextView chip(Context c, String text, int textColor) {
        TextView tv = label(c, text, 10.5f, textColor);
        tv.setGravity(Gravity.CENTER);
        tv.setLetterSpacing(0.09f);
        tv.setAllCaps(true);
        int padH = dp(c, 10);
        int padV = dp(c, 5);
        tv.setPadding(padH, padV, padH, padV);
        tv.setBackground(rounded(0x1FFFFFFF, dp(c, 10), 0x33FFFFFF, 1));
        return tv;
    }

    public static GradientDrawable rounded(int fill, float radius, int stroke, float strokeWidth) {
        GradientDrawable d = new GradientDrawable();
        d.setShape(GradientDrawable.RECTANGLE);
        d.setCornerRadius(radius);
        d.setColor(fill);
        if (strokeWidth > 0) d.setStroke(Math.max(1, Math.round(strokeWidth)), stroke);
        return d;
    }

    public static GradientDrawable pill(int fill, int stroke) {
        GradientDrawable d = new GradientDrawable();
        d.setShape(GradientDrawable.RECTANGLE);
        d.setCornerRadius(1000f);
        d.setColor(fill);
        d.setStroke(1, stroke);
        return d;
    }

    public static LinearLayout row(Context c) {
        LinearLayout l = new LinearLayout(c);
        l.setOrientation(LinearLayout.HORIZONTAL);
        l.setGravity(Gravity.CENTER_VERTICAL);
        return l;
    }

    public static LinearLayout column(Context c) {
        LinearLayout l = new LinearLayout(c);
        l.setOrientation(LinearLayout.VERTICAL);
        return l;
    }

    public static LinearLayout.LayoutParams lp(int w, int h) {
        return new LinearLayout.LayoutParams(w, h);
    }

    public static void setAlpha(View v, float a) {
        v.setAlpha(a);
    }

    public static int alpha(int color, float a) {
        int al = Math.round(Color.alpha(color) * a);
        return Color.argb(Math.max(0, Math.min(255, al)),
                Color.red(color), Color.green(color), Color.blue(color));
    }
}
