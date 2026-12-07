package com.cinema.horizon.camera;

import android.content.Context;
import android.hardware.camera2.CameraAccessException;
import android.hardware.camera2.CameraCharacteristics;
import android.hardware.camera2.CameraManager;
import android.os.Build;
import android.util.Log;
import android.util.SizeF;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Rear lens map for the supported bodies.
 *
 * Xiaomi 15   : 0.6x ultra-wide / 1.0x main / 2.6x telephoto
 * Xiaomi 17   : 0.7x ultra-wide / 1.0x main / 2.6x telephoto
 *
 * Physical cameras are enumerated from Camera2 and their 35 mm equivalent focal
 * lengths are matched to the profile so zoom requests land on real optics.
 */
public final class LensKit {

    public static final float TELE_THRESHOLD = 2.6f;
    public static final float MAX_ZOOM = 6.0f;
    public static final float DEFAULT_ZOOM = 2.5f;

    public static final class Lens {
        public final String id;
        public final String label;
        public final float zoom;
        public final float eqFocal;
        public final boolean tele;

        Lens(String id, String label, float zoom, float eqFocal, boolean tele) {
            this.id = id;
            this.label = label;
            this.zoom = zoom;
            this.eqFocal = eqFocal;
            this.tele = tele;
        }
    }

    public final String profileName;
    public final List<Lens> lenses = new ArrayList<>();
    public final String mainCameraId;
    public final float ultrawideZoom;
    public final float wideZoom;
    public final float teleZoom;
    public final float sensorAspect;

    private LensKit(String profileName, String mainId, float uw, float wide, float tele, float sensorAspect) {
        this.profileName = profileName;
        this.mainCameraId = mainId;
        this.ultrawideZoom = uw;
        this.wideZoom = wide;
        this.teleZoom = tele;
        this.sensorAspect = sensorAspect;
    }

    public static LensKit detect(Context context) {
        CameraManager cm = (CameraManager) context.getSystemService(Context.CAMERA_SERVICE);
        String model = (Build.MODEL + " " + Build.DEVICE + " " + Build.PRODUCT).toLowerCase(Locale.US);
        boolean xiaomi = model.contains("xiaomi") || model.contains("redmi") || model.contains("mi ");
        boolean is17 = xiaomi && (model.contains("2512") || model.contains("17"));
        boolean is15 = xiaomi && !is17 && (model.contains("2412") || model.contains("2510")
                || model.contains("xiaomi 15") || model.contains("mi 15") || model.contains("15"));

        float uw = is17 ? 0.7f : 0.6f;
        float wide = 1.0f;
        float tele = 2.6f;
        String profile = is17 ? "Xiaomi 17" : is15 ? "Xiaomi 15" : (xiaomi ? "Xiaomi" : "Generic");

        // Enumerate rear cameras, estimate 35 mm equivalents.
        String widestId = null;
        float widestEq = Float.MAX_VALUE;
        List<float[]> cams = new ArrayList<>(); // {eq, idIndex, aspect}
        List<String> ids = new ArrayList<>();
        String mainId = "0";
        try {
            String[] cameraIds = cm.getCameraIdList();
            float minEq = Float.MAX_VALUE;
            for (String id : cameraIds) {
                CameraCharacteristics ch = cm.getCameraCharacteristics(id);
                Integer facing = ch.get(CameraCharacteristics.LENS_FACING);
                if (facing == null || facing != CameraCharacteristics.LENS_FACING_BACK) continue;
                Float focal = null;
                float[] fl = ch.get(CameraCharacteristics.LENS_INFO_AVAILABLE_FOCAL_LENGTHS);
                if (fl != null && fl.length > 0) focal = fl[0];
                SizeF size = ch.get(CameraCharacteristics.SENSOR_INFO_PHYSICAL_SIZE);
                if (focal == null || size == null) continue;
                double diag = Math.sqrt(size.getWidth() * size.getWidth() + size.getHeight() * size.getHeight());
                if (diag <= 0) continue;
                float eq = (float) (focal * 43.266 / diag);
                float aspect = size.getWidth() / size.getHeight();
                ids.add(id);
                cams.add(new float[]{eq, aspect});
                if (eq < minEq) {
                    minEq = eq;
                    widestId = id;
                }
            }
            // Prefer the logical multi-camera (largest CONTROL_ZOOM_RATIO range) so the
            // platform can hand the stream between physical lenses at the tele threshold.
            String logicalId = null;
            float bestRange = 0f;
            for (String id : cameraIds) {
                CameraCharacteristics ch = cm.getCameraCharacteristics(id);
                Integer facing = ch.get(CameraCharacteristics.LENS_FACING);
                if (facing == null || facing != CameraCharacteristics.LENS_FACING_BACK) continue;
                if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.R) {
                    android.util.Range<Float> range = ch.get(CameraCharacteristics.CONTROL_ZOOM_RATIO_RANGE);
                    if (range != null && range.getUpper() > bestRange) {
                        bestRange = range.getUpper();
                        logicalId = id;
                    }
                }
            }
            if (logicalId != null) {
                mainId = logicalId;
            } else if (minEq < Float.MAX_VALUE) {
                float bestDelta = Float.MAX_VALUE;
                for (int i = 0; i < cams.size(); i++) {
                    float eq = cams.get(i)[0];
                    float d = Math.abs(eq - 24f);
                    if (d < bestDelta) {
                        bestDelta = d;
                        mainId = ids.get(i);
                    }
                }
            }
        } catch (CameraAccessException | RuntimeException e) {
            Log.w("LensKit", "Camera enumeration failed", e);
        }

        LensKit kit = new LensKit(profile, mainId, uw, wide, tele, 4f / 3f);
        // Physical ids: ultra-wide (widest), main, telephoto (nearest to ~2.4x main equivalent).
        String uwId = widestId != null ? widestId : mainId;
        String teleId = mainId;
        float widestEq2 = Float.MAX_VALUE;
        float mainEq = 24f;
        for (int i = 0; i < cams.size(); i++) {
            float eq = cams.get(i)[0];
            if (ids.get(i).equals(mainId)) mainEq = eq;
        }
        float teleTarget = mainEq * tele;
        float bestTele = Float.MAX_VALUE;
        for (int i = 0; i < cams.size(); i++) {
            float eq = cams.get(i)[0];
            if (eq <= mainEq * 1.15f) continue;
            float d = Math.abs(eq - teleTarget);
            if (d < bestTele) {
                bestTele = d;
                teleId = ids.get(i);
                widestEq2 = eq;
            }
        }
        kit.lenses.add(new Lens(uwId, is17 ? "0.7×" : "0.6×", uw, mainEq * uw, false));
        kit.lenses.add(new Lens(mainId, "1×", wide, mainEq, false));
        kit.lenses.add(new Lens(teleId, "2.6×", tele, widestEq2 == Float.MAX_VALUE ? mainEq * tele : widestEq2, true));
        return kit;
    }

    public Lens lensForZoom(float zoom) {
        if (zoom >= TELE_THRESHOLD) return lenses.get(2);
        if (zoom < 0.95f) return lenses.get(0);
        return lenses.get(1);
    }

    public String zoomLabel(float zoom) {
        return String.format(Locale.US, "%.1f×", zoom);
    }

    public boolean isTeleEngaged(float zoom) {
        return zoom >= TELE_THRESHOLD;
    }
}
