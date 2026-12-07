package com.cinema.horizon.stabil;

import android.content.Context;
import android.content.SharedPreferences;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.os.Handler;
import android.os.HandlerThread;

/**
 * Automated calibration routine.
 *
 * Stage 1  Reference plane  – maps the sensor frame against a physical level surface.
 * Stage 2  Horizon reference – maps the shooting posture against an external level edge.
 * Stage 3  Gyro bias        – zero-rate offset used to correct the velocity estimate.
 *
 * Every stage is a fixed-length averaging window; the result is stored as a
 * roll/pitch offset pair plus a gyro bias scalar.
 */
public class Calibration implements SensorEventListener {

    public interface Callback {
        void onStage(int stage, float progress, String hint);

        void onComplete(Result result);

        void onFailed(String reason);
    }

    public static final class Result {
        public final float rollOffsetDeg;
        public final float pitchOffsetDeg;
        public final float gyroBiasDegPerSec;

        public Result(float rollOffsetDeg, float pitchOffsetDeg, float gyroBiasDegPerSec) {
            this.rollOffsetDeg = rollOffsetDeg;
            this.pitchOffsetDeg = pitchOffsetDeg;
            this.gyroBiasDegPerSec = gyroBiasDegPerSec;
        }
    }

    public static final int STAGE_PLANE = 1;
    public static final int STAGE_HORIZON = 2;
    public static final int STAGE_GYRO = 3;

    private static final int SAMPLES_PLANE = 90;
    private static final int SAMPLES_HORIZON = 60;
    private static final int SAMPLES_GYRO = 120;

    private final SensorManager sensorManager;
    private final HandlerThread thread;
    private final Handler handler;
    private Callback callback;

    private Sensor rotSensor;
    private Sensor gyroSensor;

    private int stage = 0;
    private int samples = 0;
    private double rollSum = 0;
    private double pitchSum = 0;
    private double gyroSum = 0;

    private float planeRoll = 0;
    private float planePitch = 0;

    private final float[] rotMat = new float[9];
    private final float[] remapped = new float[9];
    private final float[] orientation = new float[3];

    private boolean running = false;
    private boolean verticalPosture = false;

    public Calibration(Context context) {
        sensorManager = (SensorManager) context.getSystemService(Context.SENSOR_SERVICE);
        thread = new HandlerThread("HorizonCalibration");
        thread.start();
        handler = new Handler(thread.getLooper());
    }

    /** @param vertical true when the reference is a vertical surface (portrait plane). */
    public void start(boolean vertical, Callback cb) {
        if (running) return;
        String reason = null;
        rotSensor = sensorManager.getDefaultSensor(Sensor.TYPE_GAME_ROTATION_VECTOR);
        if (rotSensor == null) rotSensor = sensorManager.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR);
        gyroSensor = sensorManager.getDefaultSensor(Sensor.TYPE_GYROSCOPE);
        if (rotSensor == null) reason = "This device exposes no rotation vector sensor.";
        if (reason != null) {
            if (cb != null) cb.onFailed(reason);
            return;
        }
        callback = cb;
        verticalPosture = vertical;
        running = true;
        stage = STAGE_PLANE;
        beginStage();
        sensorManager.registerListener(this, rotSensor, SensorManager.SENSOR_DELAY_GAME, handler);
        if (gyroSensor != null) {
            sensorManager.registerListener(this, gyroSensor, SensorManager.SENSOR_DELAY_GAME, handler);
        }
    }

    public void cancel() {
        if (!running) return;
        running = false;
        sensorManager.unregisterListener(this);
        if (callback != null) callback.onFailed("Calibration cancelled.");
    }

    public void release() {
        running = false;
        sensorManager.unregisterListener(this);
        thread.quitSafely();
    }

    private void beginStage() {
        samples = 0;
        rollSum = 0;
        pitchSum = 0;
        gyroSum = 0;
    }

    @Override
    public void onSensorChanged(SensorEvent event) {
        if (!running) return;
        if (event.sensor.getType() == Sensor.TYPE_GYROSCOPE) {
            if (stage == STAGE_GYRO) {
                gyroSum += Math.toDegrees(Math.sqrt(
                        event.values[0] * event.values[0]
                                + event.values[1] * event.values[1]
                                + event.values[2] * event.values[2]));
                samples++;
                emitProgress();
                advanceIfReady();
            }
            return;
        }

        SensorManager.getRotationMatrixFromVector(rotMat, event.values);
        SensorManager.remapCoordinateSystem(rotMat, SensorManager.AXIS_X, SensorManager.AXIS_Y, remapped);
        SensorManager.getOrientation(remapped, orientation);

        float roll = (float) Math.toDegrees(orientation[2]);
        if (verticalPosture) {
            roll = (float) (Math.toDegrees(orientation[1]));
        }
        float pitch = (float) Math.toDegrees(orientation[1]);
        rollSum += roll;
        pitchSum += pitch;
        samples++;
        emitProgress();
        advanceIfReady();
    }

    private void advanceIfReady() {
        if (stage == STAGE_PLANE && samples >= SAMPLES_PLANE) {
            planeRoll = (float) (rollSum / samples);
            planePitch = (float) (pitchSum / samples);
            stage = STAGE_HORIZON;
            beginStage();
            if (callback != null) {
                callback.onStage(STAGE_HORIZON, 0f, "Align the horizon line to a real-world level edge.");
            }
        } else if (stage == STAGE_HORIZON && samples >= SAMPLES_HORIZON) {
            stage = STAGE_GYRO;
            beginStage();
            if (callback != null) {
                callback.onStage(STAGE_GYRO, 0f, "Rest the device still. Measuring gyro zero-rate bias.");
            }
        } else if (stage == STAGE_GYRO && samples >= SAMPLES_GYRO) {
            float gyroBias = (float) (gyroSum / Math.max(1, samples));
            Result result = new Result(planeRoll, planePitch, gyroBias);
            running = false;
            sensorManager.unregisterListener(this);
            if (callback != null) callback.onComplete(result);
        }
    }

    private void emitProgress() {
        if (callback == null) return;
        int total = stage == STAGE_PLANE ? SAMPLES_PLANE
                : stage == STAGE_HORIZON ? SAMPLES_HORIZON : SAMPLES_GYRO;
        float p = Math.min(1f, samples / (float) total);
        String hint = stage == STAGE_PLANE
                ? "Hold the device against a flat, level reference."
                : stage == STAGE_HORIZON
                ? "Align the horizon line to a real-world level edge."
                : "Rest the device still. Measuring gyro zero-rate bias.";
        callback.onStage(stage, p, hint);
    }

    @Override
    public void onAccuracyChanged(Sensor sensor, int accuracy) {
    }

    // --- persistence -------------------------------------------------------

    public static void save(Context context, Result r) {
        prefs(context).edit()
                .putFloat("cal_roll", r.rollOffsetDeg)
                .putFloat("cal_pitch", r.pitchOffsetDeg)
                .putFloat("cal_gyro", r.gyroBiasDegPerSec)
                .apply();
    }

    public static Result load(Context context) {
        SharedPreferences p = prefs(context);
        return new Result(p.getFloat("cal_roll", 0f), p.getFloat("cal_pitch", 0f),
                p.getFloat("cal_gyro", 0f));
    }

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("horizon_calibration", Context.MODE_PRIVATE);
    }
}
