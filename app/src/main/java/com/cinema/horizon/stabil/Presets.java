package com.cinema.horizon.stabil;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/** Named rig presets: lock sensitivity, auto-level recovery and boundary margins. */
public final class Presets {

    public static final class Preset {
        public String name = "Custom";
        public int mode = Stabilizer.Mode.STABILIZE_AND_LOCK.ordinal();
        public float sensitivity = 0.65f;
        public float recovery = 240f;
        public float margin = 0.02f;
        public float leadMs = 34f;
        public boolean deflicker = true;
        public boolean prediction = true;
        public float zoomLimit = 2.5f;

        public Preset copy() {
            Preset p = new Preset();
            p.name = name;
            p.mode = mode;
            p.sensitivity = sensitivity;
            p.recovery = recovery;
            p.margin = margin;
            p.leadMs = leadMs;
            p.deflicker = deflicker;
            p.prediction = prediction;
            p.zoomLimit = zoomLimit;
            return p;
        }
    }

    private static final String KEY = "preset_json";

    public static List<Preset> defaults() {
        List<Preset> out = new ArrayList<>();

        Preset cinema = new Preset();
        cinema.name = "Cinema Gimbal";
        cinema.mode = Stabilizer.Mode.STABILIZE_AND_LOCK.ordinal();
        cinema.sensitivity = 0.62f;
        cinema.recovery = 180f;
        cinema.margin = 0.035f;
        cinema.leadMs = 28f;
        out.add(cinema);

        Preset action = new Preset();
        action.name = "Action / Barrel Roll";
        action.mode = Stabilizer.Mode.STABILIZE_AND_LOCK.ordinal();
        action.sensitivity = 0.95f;
        action.recovery = 520f;
        action.margin = 0.075f;
        action.leadMs = 52f;
        out.add(action);

        Preset drone = new Preset();
        drone.name = "Drone Smooth";
        drone.mode = Stabilizer.Mode.HORIZON_LOCK.ordinal();
        drone.sensitivity = 0.48f;
        drone.recovery = 90f;
        drone.margin = 0.02f;
        drone.leadMs = 20f;
        out.add(drone);

        Preset handheld = new Preset();
        handheld.name = "Handheld Doc";
        handheld.mode = Stabilizer.Mode.STABILIZATION.ordinal();
        handheld.sensitivity = 0.55f;
        handheld.recovery = 140f;
        handheld.margin = 0.012f;
        handheld.leadMs = 24f;
        out.add(handheld);

        return out;
    }

    public static List<Preset> load(Context context) {
        SharedPreferences p = context.getSharedPreferences("horizon_presets", Context.MODE_PRIVATE);
        String json = p.getString(KEY, null);
        if (json == null) return defaults();
        try {
            JSONArray arr = new JSONArray(json);
            List<Preset> out = new ArrayList<>();
            for (int i = 0; i < arr.length(); i++) {
                JSONObject o = arr.getJSONObject(i);
                Preset pr = new Preset();
                pr.name = o.optString("name", "Preset " + (i + 1));
                pr.mode = o.optInt("mode", 3);
                pr.sensitivity = (float) o.optDouble("sensitivity", 0.65);
                pr.recovery = (float) o.optDouble("recovery", 240);
                pr.margin = (float) o.optDouble("margin", 0.02);
                pr.leadMs = (float) o.optDouble("lead", 34);
                pr.deflicker = o.optBoolean("deflicker", true);
                pr.prediction = o.optBoolean("prediction", true);
                pr.zoomLimit = (float) o.optDouble("zoomLimit", 2.5);
                out.add(pr);
            }
            return out.isEmpty() ? defaults() : out;
        } catch (Exception e) {
            return defaults();
        }
    }

    public static void save(Context context, List<Preset> presets) {
        JSONArray arr = new JSONArray();
        try {
            for (Preset p : presets) {
                JSONObject o = new JSONObject();
                o.put("name", p.name);
                o.put("mode", p.mode);
                o.put("sensitivity", p.sensitivity);
                o.put("recovery", p.recovery);
                o.put("margin", p.margin);
                o.put("lead", p.leadMs);
                o.put("deflicker", p.deflicker);
                o.put("prediction", p.prediction);
                o.put("zoomLimit", p.zoomLimit);
                arr.put(o);
            }
        } catch (Exception ignored) {
        }
        context.getSharedPreferences("horizon_presets", Context.MODE_PRIVATE)
                .edit().putString(KEY, arr.toString()).apply();
    }
}
