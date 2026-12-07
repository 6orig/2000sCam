package com.cinema.horizon;

import android.Manifest;
import android.app.Activity;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.hardware.SensorManager;
import android.hardware.display.DisplayManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.Looper;
import android.os.PowerManager;
import android.util.Log;
import android.util.Size;
import android.view.Choreographer;
import android.view.Gravity;
import android.view.Surface;
import android.view.SurfaceHolder;
import android.view.SurfaceView;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.SeekBar;
import android.widget.Space;
import android.widget.Switch;
import android.widget.TextView;
import android.widget.Toast;

import com.cinema.horizon.camera.CameraEngine;
import com.cinema.horizon.camera.LensKit;
import com.cinema.horizon.camera.StillWriter;
import com.cinema.horizon.camera.VideoRecorder;
import com.cinema.horizon.gl.GlEngine;
import com.cinema.horizon.stabil.Calibration;
import com.cinema.horizon.stabil.FrameSolve;
import com.cinema.horizon.stabil.Presets;
import com.cinema.horizon.stabil.Stabilizer;
import com.cinema.horizon.stabil.Telemetry;
import com.cinema.horizon.ui.LevelSphereView;
import com.cinema.horizon.ui.LiquidGlassBar;
import com.cinema.horizon.ui.TelemetryView;
import com.cinema.horizon.ui.UiKit;
import com.cinema.horizon.ui.ZoomDock;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

public class MainActivity extends Activity implements GlEngine.Callback, CameraEngine.Listener {

    private static final String TAG = "HorizonMain";
    private static final int REQ_PERMS = 41;

    private static final String PREFS = "horizon_settings";
    private static final String K_MODE = "mode";
    private static final String K_ZOOM = "zoom";
    private static final String K_LIMIT = "zoom_limit";
    private static final String K_SENS = "sensitivity";
    private static final String K_RECOVERY = "recovery";
    private static final String K_MARGIN = "margin";
    private static final String K_LEAD = "lead";
    private static final String K_DEFLICKER = "deflicker";
    private static final String K_PREDICTION = "prediction";
    private static final String K_OPENGATE = "opengate";
    private static final String K_RAW = "raw";
    private static final String K_INVERT = "invert";
    private static final String K_EDGE = "edge";
    private static final String K_THERMAL = "thermal";

    // --- state ---
    private SharedPreferences prefs;
    private Stabilizer.Mode mode = Stabilizer.Mode.STABILIZE_AND_LOCK;
    private float zoom = LensKit.DEFAULT_ZOOM;
    private float zoomLimit = 2.5f;
    private float sensitivity = 0.65f;
    private float recovery = 240f;
    private float margin = 0.02f;
    private float leadMs = 34f;
    private boolean deflicker = true;
    private boolean prediction = true;
    private boolean openGate = true;
    private boolean rawStill = false;
    private boolean invertRoll = false;
    private boolean edgeExtend = false;
    private boolean thermalAdaptive = true;
    private float thermalLevel = 0f;

    // --- views ---
    private FrameLayout root;
    private SurfaceView preview;
    private LevelSphereView sphere;
    private TelemetryView telemetryView;
    private ZoomDock zoomDock;
    private LiquidGlassBar glassBar;
    private LinearLayout lensRow;
    private TextView modeChip, statusChip, thermalChip, lensChip, recordTimer, shutterView, recordView;
    private View settingsScrim;
    private View presetsScrim;
    private View calibrationScrim;
    private TextView calibrationHint;
    private SeekBar calibrationBar;

    // --- engines ---
    private GlEngine gl;
    private CameraEngine camera;
    private Stabilizer stabilizer;
    private final Telemetry telemetry = new Telemetry();
    private Calibration calibration;
    private HandlerThread sensorThread;
    private Handler sensorHandler;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private LensKit lensKit;
    private VideoRecorder recorder;
    private boolean recording = false;
    private long recordStart = 0L;

    private boolean paused = false;
    private long lastSampleMs = 0;
    private long lastUiMs = 0;
    private long lastLightMs = 0;
    private float lastGain = 1f;
    private final List<Presets.Preset> presets = new ArrayList<>();

    private final Choreographer.FrameCallback ticker = new Choreographer.FrameCallback() {
        @Override
        public void doFrame(long frameTimeNanos) {
            onTick();
            if (!paused) Choreographer.getInstance().postFrameCallback(this);
        }
    };

    // -----------------------------------------------------------------------

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        prefs = getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        loadSettings();
        lensKit = LensKit.detect(this);
        presets.clear();
        presets.addAll(Presets.load(this));

        sensorThread = new HandlerThread("HorizonSensors", android.os.Process.THREAD_PRIORITY_URGENT_DISPLAY);
        sensorThread.start();
        sensorHandler = new Handler(sensorThread.getLooper());

        stabilizer = new Stabilizer();
        stabilizer.setMode(mode);
        stabilizer.setSensitivity(sensitivity);
        stabilizer.setRecoveryDegPerSec(recovery);
        stabilizer.setLeadMs(leadMs);
        stabilizer.setPredictionEnabled(prediction);
        stabilizer.setInvertRoll(invertRoll);
        Calibration.Result cal = Calibration.load(this);
        stabilizer.setCalibration(cal.rollOffsetDeg, cal.pitchOffsetDeg);

        buildUi();
        startThermalMonitor();

        gl = new GlEngine(this, ui);
        gl.setMargin(margin);
        gl.setDeflickerEnabled(deflicker);
        gl.setEdgeExtend(edgeExtend);
        gl.setDisplayRotation(0);

        camera = new CameraEngine(this, this);
        camera.setOpenGate(openGate);

        if (hasPermissions()) {
            startEngines();
        } else {
            requestPermissions(new String[]{Manifest.permission.CAMERA, Manifest.permission.RECORD_AUDIO},
                    REQ_PERMS);
        }
    }

    // --- settings ----------------------------------------------------------

    private void loadSettings() {
        mode = Stabilizer.Mode.fromIndex(prefs.getInt(K_MODE, Stabilizer.Mode.STABILIZE_AND_LOCK.ordinal()));
        zoom = prefs.getFloat(K_ZOOM, LensKit.DEFAULT_ZOOM);
        zoomLimit = prefs.getFloat(K_LIMIT, 2.5f);
        sensitivity = prefs.getFloat(K_SENS, 0.65f);
        recovery = prefs.getFloat(K_RECOVERY, 240f);
        margin = prefs.getFloat(K_MARGIN, 0.02f);
        leadMs = prefs.getFloat(K_LEAD, 34f);
        deflicker = prefs.getBoolean(K_DEFLICKER, true);
        prediction = prefs.getBoolean(K_PREDICTION, true);
        openGate = prefs.getBoolean(K_OPENGATE, true);
        rawStill = prefs.getBoolean(K_RAW, false);
        invertRoll = prefs.getBoolean(K_INVERT, false);
        edgeExtend = prefs.getBoolean(K_EDGE, false);
        thermalAdaptive = prefs.getBoolean(K_THERMAL, true);
    }

    private void persist() {
        prefs.edit()
                .putInt(K_MODE, mode.ordinal())
                .putFloat(K_ZOOM, zoom)
                .putFloat(K_LIMIT, zoomLimit)
                .putFloat(K_SENS, sensitivity)
                .putFloat(K_RECOVERY, recovery)
                .putFloat(K_MARGIN, margin)
                .putFloat(K_LEAD, leadMs)
                .putBoolean(K_DEFLICKER, deflicker)
                .putBoolean(K_PREDICTION, prediction)
                .putBoolean(K_OPENGATE, openGate)
                .putBoolean(K_RAW, rawStill)
                .putBoolean(K_INVERT, invertRoll)
                .putBoolean(K_EDGE, edgeExtend)
                .putBoolean(K_THERMAL, thermalAdaptive)
                .apply();
    }

    // --- UI ----------------------------------------------------------------

    private void buildUi() {
        root = new FrameLayout(this);
        root.setBackgroundColor(0xFF05080A);

        preview = new SurfaceView(this);
        preview.getHolder().addCallback(surfaceCallback);
        root.addView(preview, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        sphere = new LevelSphereView(this);
        FrameLayout.LayoutParams sphereLp = new FrameLayout.LayoutParams(
                UiKit.dp(this, 286), UiKit.dp(this, 286));
        sphereLp.gravity = Gravity.TOP | Gravity.CENTER_HORIZONTAL;
        sphereLp.topMargin = UiKit.dp(this, 78);
        root.addView(sphere, sphereLp);

        LinearLayout topStrip = UiKit.row(this);
        topStrip.setPadding(UiKit.dp(this, 14), UiKit.dp(this, 14), UiKit.dp(this, 14), 0);
        FrameLayout.LayoutParams topLp = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        topLp.gravity = Gravity.TOP;
        root.addView(topStrip, topLp);

        LinearLayout brandCol = UiKit.column(this);
        TextView brand = UiKit.label(this, "HORIZON LOCK", 12f, UiKit.INK);
        brand.setLetterSpacing(0.34f);
        TextView sub = UiKit.label(this, "OPEN GATE · GIMBAL CORE", 8f, 0x73FFFFFF);
        sub.setLetterSpacing(0.26f);
        brandCol.addView(brand);
        brandCol.addView(sub);
        topStrip.addView(brandCol, new LinearLayout.LayoutParams(0,
                ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        statusChip = UiKit.chip(this, "LOCKED", UiKit.ACCENT);
        topStrip.addView(statusChip);

        modeChip = UiKit.chip(this, "STAB + LOCK", 0xE6FFFFFF);
        LinearLayout.LayoutParams chipLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        chipLp.leftMargin = UiKit.dp(this, 6);
        topStrip.addView(modeChip, chipLp);

        thermalChip = UiKit.chip(this, "THERM 0%", 0xB3FFFFFF);
        LinearLayout.LayoutParams thermalLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        thermalLp.leftMargin = UiKit.dp(this, 6);
        topStrip.addView(thermalChip, thermalLp);

        lensRow = UiKit.row(this);
        lensRow.setPadding(UiKit.dp(this, 14), UiKit.dp(this, 8), UiKit.dp(this, 14), 0);
        FrameLayout.LayoutParams lensLp = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lensLp.gravity = Gravity.TOP;
        lensLp.topMargin = UiKit.dp(this, 60);
        root.addView(lensRow, lensLp);
        buildLensChips();

        telemetryView = new TelemetryView(this, telemetry);
        FrameLayout.LayoutParams telLp = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, UiKit.dp(this, 112));
        telLp.gravity = Gravity.TOP;
        telLp.topMargin = UiKit.dp(this, 100);
        telLp.leftMargin = UiKit.dp(this, 12);
        telLp.rightMargin = UiKit.dp(this, 12);
        telemetryView.setVisibility(View.GONE);
        root.addView(telemetryView, telLp);

        LinearLayout bottom = UiKit.column(this);
        bottom.setGravity(Gravity.CENTER_HORIZONTAL);
        FrameLayout.LayoutParams bottomLp = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        bottomLp.gravity = Gravity.BOTTOM;
        bottomLp.bottomMargin = UiKit.dp(this, 12);
        root.addView(bottom, bottomLp);

        zoomDock = new ZoomDock(this);
        zoomDock.configure(lensKit.ultrawideZoom, Math.max(zoomLimit, lensKit.ultrawideZoom + 0.2f),
                LensKit.TELE_THRESHOLD, lensKit.ultrawideZoom, 1f);
        zoomDock.setValue(Math.min(zoom, zoomLimit));
        zoomDock.setListener((z, settled) -> {
            applyZoom(z);
            if (settled) persist();
        });
        LinearLayout.LayoutParams dockLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, UiKit.dp(this, 72));
        dockLp.leftMargin = UiKit.dp(this, 14);
        dockLp.rightMargin = UiKit.dp(this, 14);
        bottom.addView(zoomDock, dockLp);

        glassBar = new LiquidGlassBar(this);
        LinearLayout.LayoutParams barLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, UiKit.dp(this, 84));
        barLp.leftMargin = UiKit.dp(this, 10);
        barLp.rightMargin = UiKit.dp(this, 10);
        bottom.addView(glassBar, barLp);
        buildBarContent();

        recordTimer = UiKit.mono(this, "", 11f, UiKit.DANGER);
        FrameLayout.LayoutParams timerLp = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        timerLp.gravity = Gravity.TOP | Gravity.CENTER_HORIZONTAL;
        timerLp.topMargin = UiKit.dp(this, 44);
        recordTimer.setVisibility(View.GONE);
        root.addView(recordTimer, timerLp);

        setContentView(root);
        applyModeToUi();
        highlightLensChip();
    }

    private void buildLensChips() {
        lensRow.removeAllViews();
        for (LensKit.Lens lens : lensKit.lenses) {
            TextView chip = UiKit.chip(this, lens.label, 0xE6FFFFFF);
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lp.rightMargin = UiKit.dp(this, 6);
            chip.setOnClickListener(v -> selectLens(lens));
            lensRow.addView(chip, lp);
        }
        lensChip = UiKit.chip(this, lensKit.profileName, 0x73FFFFFF);
        lensRow.addView(lensChip);
    }

    private void buildBarContent() {
        LinearLayout content = glassBar.content();
        content.removeAllViews();

        LinearLayout modes = UiKit.row(this);
        content.addView(modes, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1.2f));
        String[] labels = {"STAB", "LOCK", "BOTH"};
        Stabilizer.Mode[] values = {Stabilizer.Mode.STABILIZATION, Stabilizer.Mode.HORIZON_LOCK,
                Stabilizer.Mode.STABILIZE_AND_LOCK};
        for (int i = 0; i < labels.length; i++) {
            Stabilizer.Mode m = values[i];
            TextView pill = UiKit.label(this, labels[i], 8.5f, 0xD9FFFFFF);
            pill.setGravity(Gravity.CENTER);
            pill.setLetterSpacing(0.1f);
            pill.setPadding(UiKit.dp(this, 6), UiKit.dp(this, 7), UiKit.dp(this, 6), UiKit.dp(this, 7));
            pill.setBackground(UiKit.pill(0x1AFFFFFF, 0x33FFFFFF));
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0,
                    ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
            lp.rightMargin = UiKit.dp(this, 4);
            pill.setOnClickListener(v -> setMode(m));
            pill.setTag(m);
            modes.addView(pill, lp);
        }

        spacerRow(content, 6);

        shutterView = UiKit.label(this, "", 11f, Color.BLACK);
        shutterView.setBackground(shutterDrawable());
        shutterView.setOnClickListener(v -> captureStill());
        content.addView(shutterView, new LinearLayout.LayoutParams(
                UiKit.dp(this, 52), UiKit.dp(this, 52)));

        spacerRow(content, 8);

        recordView = UiKit.label(this, "", 11f, Color.BLACK);
        recordView.setBackground(recordDrawable(false));
        recordView.setOnClickListener(v -> toggleRecording());
        content.addView(recordView, new LinearLayout.LayoutParams(
                UiKit.dp(this, 40), UiKit.dp(this, 40)));

        spacerRow(content, 8);

        content.addView(barButton("SET", v -> showSettings()));
        spacerRow(content, 4);
        content.addView(barButton("PRE", v -> showPresets()));
        spacerRow(content, 4);
        content.addView(barButton("TLM", v -> toggleTelemetry()));
    }

    private TextView barButton(String label, View.OnClickListener click) {
        TextView tv = UiKit.label(this, label, 8.5f, 0xC6FFFFFF);
        tv.setGravity(Gravity.CENTER);
        tv.setLetterSpacing(0.08f);
        tv.setPadding(UiKit.dp(this, 7), UiKit.dp(this, 7), UiKit.dp(this, 7), UiKit.dp(this, 7));
        tv.setBackground(UiKit.pill(0x1AFFFFFF, 0x2EFFFFFF));
        tv.setOnClickListener(click);
        return tv;
    }

    private void spacerRow(LinearLayout parent, int dp) {
        Space s = new Space(this);
        parent.addView(s, new LinearLayout.LayoutParams(UiKit.dp(this, dp), 1));
    }

    private GradientDrawable shutterDrawable() {
        GradientDrawable d = new GradientDrawable(GradientDrawable.Orientation.TL_BR,
                new int[]{0xFFFFFFFF, 0xFFCFEFE7});
        d.setShape(GradientDrawable.OVAL);
        d.setStroke(UiKit.dp(this, 2), 0x66FFFFFF);
        return d;
    }

    private GradientDrawable recordDrawable(boolean active) {
        GradientDrawable d = new GradientDrawable(GradientDrawable.Orientation.TL_BR,
                new int[]{active ? 0xFFFF8A8A : 0xFFFF5B5B, 0xFFB3261E});
        d.setShape(GradientDrawable.OVAL);
        d.setStroke(UiKit.dp(this, 2), 0x66FFFFFF);
        return d;
    }

    // --- engine lifecycle --------------------------------------------------

    private boolean hasPermissions() {
        return checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED;
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_PERMS) {
            if (hasPermissions()) {
                startEngines();
            } else {
                Toast.makeText(this, "Camera permission is required to run the pipeline.",
                        Toast.LENGTH_LONG).show();
            }
        }
    }

    private void startEngines() {
        if (gl == null) return;
        gl.start();
        Surface current = preview.getHolder().getSurface();
        if (current != null && current.isValid()) {
            gl.setPreviewSurface(current, preview.getWidth(), preview.getHeight());
        }
        SensorManager sm = (SensorManager) getSystemService(Context.SENSOR_SERVICE);
        if (!stabilizer.attach(sm, sensorHandler)) {
            Toast.makeText(this, "No gyroscope / rotation sensor — lock unavailable.",
                    Toast.LENGTH_LONG).show();
        }
        camera.open(lensKit.mainCameraId);
        applyZoom(zoom);
        paused = false;
        Choreographer.getInstance().postFrameCallback(ticker);
        updateSensorRotation();
    }

    private void stopEngines() {
        paused = true;
        Choreographer.getInstance().removeFrameCallback(ticker);
        stabilizer.detach();
        camera.close();
        gl.stop();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (hasPermissions() && gl != null && !gl.isRunning()) startEngines();
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (recording) stopRecording();
        stopEngines();
        persist();
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        if (calibration != null) calibration.release();
        if (camera != null) camera.release();
        if (sensorThread != null) sensorThread.quitSafely();
    }

    // --- surface -----------------------------------------------------------

    private final SurfaceHolder.Callback surfaceCallback = new SurfaceHolder.Callback() {
        @Override
        public void surfaceCreated(SurfaceHolder holder) {
        }

        @Override
        public void surfaceChanged(SurfaceHolder holder, int format, int width, int height) {
            if (gl != null) gl.setPreviewSurface(holder.getSurface(), width, height);
            updateSensorRotation();
        }

        @Override
        public void surfaceDestroyed(SurfaceHolder holder) {
            if (gl != null) gl.setPreviewSurface(null, 0, 0);
        }
    };

    private int currentDisplayRotationDeg() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            DisplayManager dm = getSystemService(DisplayManager.class);
            return dm.getDisplay(android.view.Display.DEFAULT_DISPLAY).getRotation() * 90;
        }
        return getWindowManager().getDefaultDisplay().getRotation() * 90;
    }

    private void updateSensorRotation() {
        int rotationDeg = currentDisplayRotationDeg();
        if (camera != null) {
            int sensor = camera.getSensorOrientation();
            int base = ((sensor - rotationDeg) % 360 + 360) % 360;
            if (gl != null) gl.setDisplayRotation(base);
        }
        if (stabilizer != null) stabilizer.setDisplayRotation(rotationDeg / 90);
    }

    // --- GL callbacks ------------------------------------------------------

    @Override
    public void onCameraSurfaceReady(Surface surface) {
        if (camera != null) camera.attachPreview(surface, preview.getWidth(), preview.getHeight());
    }

    @Override
    public void onBackdrop(Bitmap frame) {
        if (glassBar == null || preview == null || preview.getHeight() == 0) return;
        int[] barLoc = new int[2];
        int[] prevLoc = new int[2];
        glassBar.getLocationOnScreen(barLoc);
        preview.getLocationOnScreen(prevLoc);
        float left = (barLoc[0] - prevLoc[0]) / (float) preview.getWidth();
        float top = (barLoc[1] - prevLoc[1]) / (float) preview.getHeight();
        float right = left + glassBar.getWidth() / (float) preview.getWidth();
        float bottom = top + glassBar.getHeight() / (float) preview.getHeight();
        glassBar.setBackdrop(frame, new float[]{left, top, right, bottom});
    }

    @Override
    public void onFrameStats(long ns, float rollDeg, float driftDeg, float gain, float luma, float thermal) {
        lastGain = gain;
        telemetry.logFrame(ns, rollDeg, driftDeg, gain, thermal);
    }

    @Override
    public void onGlError(String message) {
        Log.e(TAG, message);
        Toast.makeText(this, message, Toast.LENGTH_LONG).show();
    }

    // --- camera callbacks --------------------------------------------------

    @Override
    public void onCameraOpened(Size previewSize, int sensorOrientation, boolean rawSupported) {
        if (gl != null) gl.setInputSize(previewSize.getWidth(), previewSize.getHeight());
        updateSensorRotation();
    }

    @Override
    public void onSessionReady(Size previewSize) {
        if (gl != null) gl.setInputSize(previewSize.getWidth(), previewSize.getHeight());
    }

    @Override
    public void onError(String message) {
        ui.post(() -> Toast.makeText(this, message, Toast.LENGTH_LONG).show());
    }

    // --- per-frame ---------------------------------------------------------

    private void onTick() {
        FrameSolve s = stabilizer.getSolve();
        if (gl != null) gl.setSolve(s);

        long now = System.currentTimeMillis();
        if (now - lastSampleMs >= 40) {
            lastSampleMs = now;
            telemetry.addSample(System.nanoTime(), s.rollVel, s.pitchVel, s.driftDeg, thermalLevel);
        }

        sphere.update(s.rollDeg, s.pitchDeg, s.driftDeg, s.rollVel, s.engaged, thermalLevel,
                modeShort(), lensLabel());

        if (now - lastLightMs >= 80) {
            lastLightMs = now;
            glassBar.setLight(clamp(-s.rollDeg / 26f), clamp(-s.pitchDeg / 40f));
        }

        if (now - lastUiMs >= 220) {
            lastUiMs = now;
            if (telemetryView.getVisibility() == View.VISIBLE) telemetryView.refresh();
            updateChips(s);
        }
        if (recording) {
            long ms = System.currentTimeMillis() - recordStart;
            recordTimer.setText(String.format(Locale.US, "%02d:%02d.%d",
                    ms / 60000, (ms / 1000) % 60, (ms % 1000) / 100));
        }
    }

    private float clamp(float v) {
        return Math.max(-1f, Math.min(1f, v));
    }

    private void updateChips(FrameSolve s) {
        if (statusChip != null) {
            statusChip.setText(s.engaged ? "LOCKED" : String.format(Locale.US, "Δ %.2f°", s.driftDeg));
            statusChip.setTextColor(s.engaged ? UiKit.ACCENT : UiKit.WARN);
        }
        if (thermalChip != null) {
            thermalChip.setText(String.format(Locale.US, "THERM %.0f%%", thermalLevel * 100));
            thermalChip.setTextColor(thermalLevel < 0.4f ? 0xB3FFFFFF
                    : thermalLevel < 0.7f ? UiKit.WARN : UiKit.DANGER);
            thermalChip.setBackground(UiKit.pill(0x1AFFFFFF, thermalLevel > 0.6f ? 0x66FFC25C : 0x33FFFFFF));
        }
        if (lensChip != null) lensChip.setText(lensLabel());
        modeChip.setText(modeShortLong());
    }

    private String modeShort() {
        switch (mode) {
            case STABILIZATION:
                return "STABILIZATION";
            case HORIZON_LOCK:
                return "HORIZON LOCK";
            case STABILIZE_AND_LOCK:
                return "STAB + LOCK";
            default:
                return "OFF";
        }
    }

    private String modeShortLong() {
        return mode == Stabilizer.Mode.STABILIZE_AND_LOCK ? "STAB + LOCK" : modeShort();
    }

    private String lensLabel() {
        LensKit.Lens l = lensKit.lensForZoom(zoom);
        return l.label + (l.tele && zoom >= LensKit.TELE_THRESHOLD ? " TELE" : "");
    }

    // --- controls ----------------------------------------------------------

    private void setMode(Stabilizer.Mode m) {
        mode = m;
        stabilizer.setMode(m);
        applyModeToUi();
        persist();
        haptic();
    }

    private void applyModeToUi() {
        if (modeChip != null) modeChip.setText(modeShortLong());
        if (glassBar == null) return;
        LinearLayout content = glassBar.content();
        if (content.getChildCount() == 0) return;
        java.lang.Object first = content.getChildAt(0);
        if (!(first instanceof LinearLayout)) return;
        LinearLayout modes = (LinearLayout) first;
        for (int i = 0; i < modes.getChildCount(); i++) {
            TextView pill = (TextView) modes.getChildAt(i);
            boolean active = pill.getTag() == mode;
            pill.setBackground(active
                    ? UiKit.pill(0x4D7BE0C8, 0x99CFF7EC)
                    : UiKit.pill(0x1AFFFFFF, 0x33FFFFFF));
            pill.setTextColor(active ? 0xFFFFFFFF : 0xD9FFFFFF);
            pill.setAlpha(active ? 1f : 0.72f);
        }
    }

    private void applyZoom(float z) {
        zoom = Math.max(lensKit.ultrawideZoom, Math.min(LensKit.MAX_ZOOM, z));
        if (zoom > zoomLimit) {
            zoomLimit = Math.min(LensKit.MAX_ZOOM, zoom);
            zoomDock.configure(lensKit.ultrawideZoom, zoomLimit, LensKit.TELE_THRESHOLD,
                    lensKit.ultrawideZoom, 1f);
            persist();
        }
        zoomDock.setValue(zoom);
        if (camera != null) camera.setZoom(zoom);
        if (lensChip != null) lensChip.setText(lensLabel());
        highlightLensChip();
    }

    private void selectLens(LensKit.Lens lens) {
        if (lens.zoom >= LensKit.TELE_THRESHOLD && zoomLimit < LensKit.TELE_THRESHOLD) {
            zoomLimit = LensKit.MAX_ZOOM;
            zoomDock.configure(lensKit.ultrawideZoom, zoomLimit, LensKit.TELE_THRESHOLD,
                    lensKit.ultrawideZoom, 1f);
            Toast.makeText(this, "Zoom limit raised to 6.0× for the telephoto", Toast.LENGTH_SHORT).show();
        }
        applyZoom(lens.zoom);
        persist();
        haptic();
    }

    private void highlightLensChip() {
        if (lensRow == null) return;
        LensKit.Lens active = lensKit.lensForZoom(zoom);
        for (int i = 0; i < lensRow.getChildCount() && i < lensKit.lenses.size(); i++) {
            View v = lensRow.getChildAt(i);
            if (!(v instanceof TextView)) continue;
            TextView tv = (TextView) v;
            boolean on = lensKit.lenses.get(i) == active;
            tv.setBackground(UiKit.pill(on ? 0x4D7BE0C8 : 0x1AFFFFFF, on ? 0x99CFF7EC : 0x33FFFFFF));
            tv.setTextColor(on ? 0xFFFFFFFF : 0xD9FFFFFF);
        }
    }

    private void haptic() {
        try {
            android.os.Vibrator v = (android.os.Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
            if (v != null && v.hasVibrator()) {
                v.vibrate(android.os.VibrationEffect.createOneShot(12,
                        android.os.VibrationEffect.DEFAULT_AMPLITUDE));
            }
        } catch (Exception ignored) {
        }
    }

    private void captureStill() {
        if (camera == null) return;
        haptic();
        camera.captureStill(rawStill, new StillWriter.Callback() {
            @Override
            public void onSaved(Uri uri, boolean raw) {
                ui.post(() -> Toast.makeText(MainActivity.this,
                        raw ? "Open Gate RAW saved" : "Frame saved", Toast.LENGTH_SHORT).show());
            }

            @Override
            public void onFailed(String message) {
                ui.post(() -> Toast.makeText(MainActivity.this, message, Toast.LENGTH_LONG).show());
            }
        });
    }

    private void toggleRecording() {
        if (recording) stopRecording();
        else startRecording();
    }

    private void startRecording() {
        if (recorder != null) return;
        recorder = new VideoRecorder(this);
        try {
            int rotation = currentDisplayRotationDeg();
            boolean canAudio = checkSelfPermission(Manifest.permission.RECORD_AUDIO)
                    == PackageManager.PERMISSION_GRANTED;
            Surface encSurface = recorder.prepare(openGate, canAudio, 30, rotation, message ->
                    ui.post(() -> Toast.makeText(this, message, Toast.LENGTH_LONG).show()));
            Size size = recorder.size();
            // Record in the sensor's natural orientation and tag the clip with the
            // device rotation so playback stays upright in any player.
            gl.setEncoderRotation(camera != null ? camera.getSensorOrientation() : 90);
            gl.setEncoderSurface(encSurface, size.getWidth(), size.getHeight());
            recorder.start();
            recording = true;
            recordStart = System.currentTimeMillis();
            recordView.setBackground(recordDrawable(true));
            recordTimer.setVisibility(View.VISIBLE);
            recordTimer.setText("00:00.0");
            haptic();
        } catch (Exception e) {
            Toast.makeText(this, "Recording failed: " + e.getMessage(), Toast.LENGTH_LONG).show();
            recorder = null;
        }
    }

    private void stopRecording() {
        if (!recording && recorder == null) return;
        recording = false;
        if (gl != null) {
            gl.setEncoderSurface(null, 0, 0);
            gl.setEncoderRotation(-1);
        }
        Uri out = recorder != null ? recorder.stop() : null;
        recorder = null;
        if (recordView != null) recordView.setBackground(recordDrawable(false));
        if (recordTimer != null) {
            recordTimer.setText("");
            recordTimer.setVisibility(View.GONE);
        }
        if (out != null) {
            Toast.makeText(this, "Clip saved to Movies/HorizonLock", Toast.LENGTH_SHORT).show();
        }
    }

    private void toggleTelemetry() {
        boolean show = telemetryView.getVisibility() != View.VISIBLE;
        telemetryView.setVisibility(show ? View.VISIBLE : View.GONE);
        if (show) {
            telemetryView.refresh();
            sphere.animate().alpha(0.5f).setDuration(180).start();
        } else {
            sphere.animate().alpha(1f).setDuration(180).start();
        }
    }

    // --- thermal -----------------------------------------------------------

    private void startThermalMonitor() {
        try {
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            if (pm == null) return;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                applyThermal(pm.getCurrentThermalStatus());
                pm.addThermalStatusListener(getMainExecutor(), this::applyThermal);
            }
        } catch (Exception e) {
            Log.w(TAG, "thermal monitor unavailable", e);
        }
    }

    private void applyThermal(int status) {
        float level;
        switch (status) {
            case PowerManager.THERMAL_STATUS_NONE:
                level = 0f;
                break;
            case PowerManager.THERMAL_STATUS_LIGHT:
                level = 0.2f;
                break;
            case PowerManager.THERMAL_STATUS_MODERATE:
                level = 0.42f;
                break;
            case PowerManager.THERMAL_STATUS_SEVERE:
                level = 0.68f;
                break;
            case PowerManager.THERMAL_STATUS_CRITICAL:
                level = 0.86f;
                break;
            default:
                level = 1f;
                break;
        }
        thermalLevel = level;
        float applied = thermalAdaptive ? level : 0f;
        if (stabilizer != null) stabilizer.setThermalFactor(applied);
        if (gl != null) gl.setThermal(applied);
    }

    // --- settings sheet ----------------------------------------------------

    private void showSettings() {
        if (settingsScrim != null) {
            root.removeView(settingsScrim);
            settingsScrim = null;
        }
        FrameLayout scrim = new FrameLayout(this);
        scrim.setBackgroundColor(0xB305080A);
        scrim.setOnClickListener(v -> scrim.setVisibility(View.GONE));

        LiquidGlassBar panel = new LiquidGlassBar(this);
        panel.setCornerRadius(UiKit.dp(this, 26));
        panel.content().setOrientation(LinearLayout.VERTICAL);
        panel.content().setGravity(Gravity.TOP);
        panel.content().setPadding(UiKit.dp(this, 18), UiKit.dp(this, 16),
                UiKit.dp(this, 18), UiKit.dp(this, 20));

        LinearLayout content = panel.content();
        detach(panel, content);
        ScrollView scroll = new ScrollView(this);
        scroll.setClipToPadding(false);
        scroll.addView(content, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        panel.addView(scroll, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        FrameLayout.LayoutParams panelLp = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT);
        panelLp.gravity = Gravity.CENTER;
        panelLp.leftMargin = UiKit.dp(this, 12);
        panelLp.rightMargin = UiKit.dp(this, 12);
        panelLp.topMargin = UiKit.dp(this, 64);
        panelLp.bottomMargin = UiKit.dp(this, 64);

        scrim.addView(panel, panelLp);
        panel.setOnClickListener(v -> {
        });
        root.addView(scrim, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        settingsScrim = scrim;

        LinearLayout header = UiKit.row(this);
        TextView title = UiKit.label(this, "PIPELINE", 15f, UiKit.INK);
        title.setLetterSpacing(0.22f);
        header.addView(title, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        header.addView(barButton("CLOSE", v -> scrim.setVisibility(View.GONE)));
        content.addView(header);

        sectionLabel(content, "MODES");
        LinearLayout modeRow = UiKit.row(this);
        String[] labels = {"STABILIZATION", "HORIZON LOCK", "STAB + LOCK"};
        Stabilizer.Mode[] values = {Stabilizer.Mode.STABILIZATION, Stabilizer.Mode.HORIZON_LOCK,
                Stabilizer.Mode.STABILIZE_AND_LOCK};
        for (int i = 0; i < labels.length; i++) {
            final Stabilizer.Mode m = values[i];
            TextView pill = UiKit.label(this, labels[i], 8.5f, 0xE6FFFFFF);
            pill.setGravity(Gravity.CENTER);
            pill.setPadding(UiKit.dp(this, 6), UiKit.dp(this, 9), UiKit.dp(this, 6), UiKit.dp(this, 9));
            boolean active = mode == m;
            pill.setBackground(UiKit.pill(active ? 0x4D7BE0C8 : 0x1AFFFFFF,
                    active ? 0x99CFF7EC : 0x33FFFFFF));
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0,
                    ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
            lp.rightMargin = UiKit.dp(this, 4);
            pill.setOnClickListener(v -> {
                setMode(m);
                scrim.setVisibility(View.GONE);
            });
            modeRow.addView(pill, lp);
        }
        content.addView(modeRow);

        sectionLabel(content, "OPTICS");
        addSlider(content, "Zoom limit  ·  default 2.5×", 0.7f, LensKit.MAX_ZOOM, zoomLimit, v -> {
            zoomLimit = v;
            zoomDock.configure(lensKit.ultrawideZoom,
                    Math.max(zoomLimit, lensKit.ultrawideZoom + 0.2f), LensKit.TELE_THRESHOLD,
                    lensKit.ultrawideZoom, 1f);
            if (zoom > zoomLimit) applyZoom(zoomLimit);
            persist();
            return formatZoom(v);
        });
        addNote(content, "2.6× and above hands the frame over to the telephoto camera.");

        sectionLabel(content, "LOCK ENGINE");
        addSlider(content, "Lock sensitivity", 0.05f, 1f, sensitivity, v -> {
            sensitivity = v;
            stabilizer.setSensitivity(v);
            persist();
            return String.format(Locale.US, "%d%%", Math.round(v * 100));
        });
        addSlider(content, "Auto-level recovery", 15f, 720f, recovery, v -> {
            recovery = v;
            stabilizer.setRecoveryDegPerSec(v);
            persist();
            return String.format(Locale.US, "%.0f°/s", v);
        });
        addSlider(content, "Prediction lead", 0f, 90f, leadMs, v -> {
            leadMs = v;
            stabilizer.setLeadMs(v);
            persist();
            return String.format(Locale.US, "%.0fms", v);
        });
        addSlider(content, "Boundary margin", 0f, 0.12f, margin, v -> {
            margin = v;
            if (gl != null) gl.setMargin(v);
            persist();
            return String.format(Locale.US, "%.1f%%", v * 100f);
        });

        sectionLabel(content, "IMAGE");
        addSwitch(content, "Deflicker (luminosity lock)", deflicker, b -> {
            deflicker = b;
            if (gl != null) gl.setDeflickerEnabled(b);
            persist();
        });
        addSwitch(content, "Predictive gyro lead", prediction, b -> {
            prediction = b;
            stabilizer.setPredictionEnabled(b);
            persist();
        });
        addSwitch(content, "Zero-crop rotation (mirror fold)", edgeExtend, b -> {
            edgeExtend = b;
            if (gl != null) gl.setEdgeExtend(b);
            persist();
        });
        addSwitch(content, "Open Gate 4:3", openGate, b -> {
            openGate = b;
            camera.setOpenGate(b);
            persist();
        });
        addSwitch(content, "RAW DNG stills", rawStill, b -> {
            rawStill = b;
            persist();
        });
        addSwitch(content, "Invert roll axis", invertRoll, b -> {
            invertRoll = b;
            stabilizer.setInvertRoll(b);
            persist();
        });
        addSwitch(content, "Thermal-adaptive stabilization", thermalAdaptive, b -> {
            thermalAdaptive = b;
            persist();
        });

        sectionLabel(content, "SERVICE");
        LinearLayout actions = UiKit.row(this);
        actions.addView(barButton("CALIBRATE", v -> {
            scrim.setVisibility(View.GONE);
            startCalibration();
        }));
        spacerRow(actions, 6);
        actions.addView(barButton("EXPORT TELEMETRY", v -> exportTelemetry()));
        content.addView(actions);
    }

    private void detach(ViewGroup parent, View child) {
        if (child.getParent() == parent) parent.removeView(child);
    }

    private void sectionLabel(LinearLayout parent, String text) {
        TextView tv = UiKit.label(this, text, 8f, 0x66FFFFFF);
        tv.setLetterSpacing(0.24f);
        tv.setPadding(0, UiKit.dp(this, 16), 0, UiKit.dp(this, 6));
        parent.addView(tv);
    }

    private void addNote(LinearLayout parent, String text) {
        TextView tv = UiKit.label(this, text, 9f, 0x59FFFFFF);
        tv.setPadding(0, UiKit.dp(this, 2), 0, UiKit.dp(this, 2));
        parent.addView(tv);
    }

    private interface SliderListener {
        String onChanged(float v);
    }

    private interface BoolListener {
        void onChanged(boolean v);
    }

    private void addSlider(LinearLayout parent, String title, float min, float max,
                           float value, SliderListener setter) {
        LinearLayout row = UiKit.row(this);
        TextView label = UiKit.label(this, title, 11f, 0xD9FFFFFF);
        row.addView(label, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        TextView valueView = UiKit.mono(this, "", 11f, UiKit.ACCENT);
        row.addView(valueView);
        parent.addView(row);

        SeekBar bar = new SeekBar(this);
        final int steps = 1000;
        bar.setMax(steps);
        bar.setProgress(Math.round((value - min) / (max - min) * steps));
        valueView.setText(setter.onChanged(value));
        bar.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
            @Override
            public void onProgressChanged(SeekBar seekBar, int progress, boolean fromUser) {
                float v = min + (max - min) * progress / (float) steps;
                valueView.setText(setter.onChanged(v));
            }

            @Override
            public void onStartTrackingTouch(SeekBar seekBar) {
            }

            @Override
            public void onStopTrackingTouch(SeekBar seekBar) {
            }
        });
        parent.addView(bar);
    }

    private void addSwitch(LinearLayout parent, String title, boolean value, BoolListener setter) {
        LinearLayout row = UiKit.row(this);
        row.setPadding(0, UiKit.dp(this, 5), 0, UiKit.dp(this, 5));
        TextView label = UiKit.label(this, title, 11f, 0xD9FFFFFF);
        row.addView(label, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        Switch sw = new Switch(this);
        sw.setChecked(value);
        sw.setOnCheckedChangeListener((buttonView, isChecked) -> setter.onChanged(isChecked));
        row.addView(sw);
        parent.addView(row);
    }

    private String formatZoom(float v) {
        return String.format(Locale.US, "%.1f×", v);
    }

    // --- presets -----------------------------------------------------------

    private void showPresets() {
        if (presetsScrim != null) {
            root.removeView(presetsScrim);
            presetsScrim = null;
        }
        FrameLayout scrim = new FrameLayout(this);
        scrim.setBackgroundColor(0xB305080A);
        scrim.setOnClickListener(v -> scrim.setVisibility(View.GONE));

        LiquidGlassBar panel = new LiquidGlassBar(this);
        panel.setCornerRadius(UiKit.dp(this, 26));
        panel.content().setOrientation(LinearLayout.VERTICAL);
        panel.content().setGravity(Gravity.TOP);
        panel.content().setPadding(UiKit.dp(this, 18), UiKit.dp(this, 16),
                UiKit.dp(this, 18), UiKit.dp(this, 18));

        LinearLayout content = panel.content();
        detach(panel, content);
        ScrollView scroll = new ScrollView(this);
        scroll.addView(content, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        panel.addView(scroll, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.gravity = Gravity.CENTER;
        lp.leftMargin = UiKit.dp(this, 16);
        lp.rightMargin = UiKit.dp(this, 16);
        scrim.addView(panel, lp);
        panel.setOnClickListener(v -> {
        });
        root.addView(scrim);
        presetsScrim = scrim;
        rebuildPresetList();
    }

    private void rebuildPresetList() {
        if (presetsScrim == null) return;
        LiquidGlassBar panel = (LiquidGlassBar) ((FrameLayout) presetsScrim).getChildAt(0);
        LinearLayout c;
        Object child = panel.getChildAt(0);
        if (child instanceof ScrollView) {
            c = (LinearLayout) ((ScrollView) child).getChildAt(0);
        } else {
            c = panel.content();
        }
        c.removeAllViews();

        LinearLayout header = UiKit.row(this);
        TextView title = UiKit.label(this, "RIG PRESETS", 15f, UiKit.INK);
        title.setLetterSpacing(0.22f);
        header.addView(title, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        header.addView(barButton("CLOSE", v -> presetsScrim.setVisibility(View.GONE)));
        c.addView(header);

        for (Presets.Preset p : presets) {
            LinearLayout row = UiKit.row(this);
            row.setPadding(0, UiKit.dp(this, 8), 0, UiKit.dp(this, 8));
            LinearLayout col = UiKit.column(this);
            TextView name = UiKit.label(this, p.name, 12.5f, 0xF2FFFFFF);
            TextView detail = UiKit.mono(this, String.format(Locale.US,
                    "sens %.0f%%  rec %.0f°/s  margin %.1f%%  lead %.0fms",
                    p.sensitivity * 100, p.recovery, p.margin * 100, p.leadMs), 9f, 0x73FFFFFF);
            col.addView(name);
            col.addView(detail);
            row.addView(col, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            row.addView(barButton("APPLY", v -> {
                applyPreset(p);
                presetsScrim.setVisibility(View.GONE);
            }));
            c.addView(row);
        }

        LinearLayout actions = UiKit.row(this);
        actions.addView(barButton("SAVE CURRENT", v -> {
            presets.add(currentAsPreset("Preset " + (presets.size() + 1)));
            Presets.save(this, presets);
            rebuildPresetList();
            Toast.makeText(this, "Preset saved", Toast.LENGTH_SHORT).show();
        }));
        c.addView(actions);
    }

    private Presets.Preset currentAsPreset(String name) {
        Presets.Preset p = new Presets.Preset();
        p.name = name;
        p.mode = mode.ordinal();
        p.sensitivity = sensitivity;
        p.recovery = recovery;
        p.margin = margin;
        p.leadMs = leadMs;
        p.deflicker = deflicker;
        p.prediction = prediction;
        p.zoomLimit = zoomLimit;
        return p;
    }

    private void applyPreset(Presets.Preset p) {
        mode = Stabilizer.Mode.fromIndex(p.mode);
        sensitivity = p.sensitivity;
        recovery = p.recovery;
        margin = p.margin;
        leadMs = p.leadMs;
        deflicker = p.deflicker;
        prediction = p.prediction;
        zoomLimit = p.zoomLimit;

        stabilizer.setMode(mode);
        stabilizer.setSensitivity(sensitivity);
        stabilizer.setRecoveryDegPerSec(recovery);
        stabilizer.setLeadMs(leadMs);
        stabilizer.setPredictionEnabled(prediction);
        if (gl != null) {
            gl.setMargin(margin);
            gl.setDeflickerEnabled(deflicker);
        }
        zoomDock.configure(lensKit.ultrawideZoom, Math.max(zoomLimit, lensKit.ultrawideZoom + 0.2f),
                LensKit.TELE_THRESHOLD, lensKit.ultrawideZoom, 1f);
        if (zoom > zoomLimit) applyZoom(zoomLimit);
        applyModeToUi();
        persist();
        Toast.makeText(this, "Applied " + p.name, Toast.LENGTH_SHORT).show();
    }

    // --- calibration -------------------------------------------------------

    private void startCalibration() {
        if (calibrationScrim != null) {
            root.removeView(calibrationScrim);
            calibrationScrim = null;
        }
        FrameLayout scrim = new FrameLayout(this);
        scrim.setBackgroundColor(0xC705080A);

        LiquidGlassBar panel = new LiquidGlassBar(this);
        panel.setCornerRadius(UiKit.dp(this, 26));
        panel.content().setOrientation(LinearLayout.VERTICAL);
        panel.content().setGravity(Gravity.CENTER_HORIZONTAL);
        panel.content().setPadding(UiKit.dp(this, 22), UiKit.dp(this, 26),
                UiKit.dp(this, 22), UiKit.dp(this, 26));

        TextView title = UiKit.label(this, "SENSOR CALIBRATION", 13f, UiKit.INK);
        title.setLetterSpacing(0.2f);
        panel.content().addView(title);

        final TextView stageView = UiKit.mono(this, "STAGE 1 / 3", 9.5f, UiKit.ACCENT);
        stageView.setPadding(0, UiKit.dp(this, 8), 0, UiKit.dp(this, 10));
        panel.content().addView(stageView);

        calibrationHint = UiKit.label(this, "Hold the device against a flat, level reference.",
                11f, 0xD9FFFFFF);
        calibrationHint.setGravity(Gravity.CENTER);
        panel.content().addView(calibrationHint);

        calibrationBar = new SeekBar(this);
        calibrationBar.setMax(1000);
        calibrationBar.setEnabled(false);
        panel.content().addView(calibrationBar);

        TextView cancel = barButton("CANCEL", v -> {
            if (calibration != null) calibration.cancel();
            scrim.setVisibility(View.GONE);
        });
        cancel.setPadding(UiKit.dp(this, 18), UiKit.dp(this, 10),
                UiKit.dp(this, 18), UiKit.dp(this, 10));
        panel.content().addView(cancel);

        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.gravity = Gravity.CENTER;
        lp.leftMargin = UiKit.dp(this, 22);
        lp.rightMargin = UiKit.dp(this, 22);
        scrim.addView(panel, lp);
        root.addView(scrim);
        calibrationScrim = scrim;

        if (calibration != null) calibration.release();
        calibration = new Calibration(this);
        calibration.start(false, new Calibration.Callback() {
            @Override
            public void onStage(int s, float progress, String hint) {
                ui.post(() -> {
                    stageView.setText("STAGE " + s + " / 3");
                    calibrationHint.setText(hint);
                    calibrationBar.setProgress(Math.round(progress * 1000));
                });
            }

            @Override
            public void onComplete(Calibration.Result result) {
                ui.post(() -> {
                    Calibration.save(MainActivity.this, result);
                    stabilizer.setCalibration(result.rollOffsetDeg, result.pitchOffsetDeg);
                    stabilizer.resetLock();
                    if (calibrationScrim != null) calibrationScrim.setVisibility(View.GONE);
                    Toast.makeText(MainActivity.this, String.format(Locale.US,
                            "Calibrated · roll %+.2f°  pitch %+.2f°", result.rollOffsetDeg,
                            result.pitchOffsetDeg), Toast.LENGTH_LONG).show();
                });
            }

            @Override
            public void onFailed(String reason) {
                ui.post(() -> {
                    if (calibrationScrim != null) calibrationScrim.setVisibility(View.GONE);
                    Toast.makeText(MainActivity.this, reason, Toast.LENGTH_LONG).show();
                });
            }
        });
    }

    private void exportTelemetry() {
        try {
            Uri uri = telemetry.exportCsv(this);
            Toast.makeText(this, "Telemetry exported to Downloads/HorizonLock", Toast.LENGTH_LONG).show();
            Log.i(TAG, "telemetry " + uri);
        } catch (Exception e) {
            Toast.makeText(this, "Export failed: " + e.getMessage(), Toast.LENGTH_LONG).show();
        }
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        updateSensorRotation();
        root.post(() -> {
            Surface s = preview.getHolder().getSurface();
            if (gl != null && s != null && s.isValid()) {
                gl.setPreviewSurface(s, preview.getWidth(), preview.getHeight());
            }
        });
    }
}
