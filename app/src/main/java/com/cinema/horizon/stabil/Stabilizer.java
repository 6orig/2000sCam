package com.cinema.horizon.stabil;

import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.os.Handler;
import android.view.Surface;

/**
 * Gyro / rotation-vector fusion, adaptive prediction and the horizon lock controller.
 *
 * Signal flow per sensor frame:
 *   rotation vector -> quaternion -> gravity-remapped Euler (roll / pitch)
 *   -> unwrap -> One-Euro fast + slow bands -> velocity & acceleration
 *   -> predictive lead -> lock controller (with recovery slew) -> FrameSolve.
 */
public class Stabilizer implements SensorEventListener {

    public enum Mode {
        OFF("Off"),
        STABILIZATION("Stabilization"),
        HORIZON_LOCK("Horizon Lock"),
        STABILIZE_AND_LOCK("Stab + Lock");

        public final String label;

        Mode(String label) {
            this.label = label;
        }

        public static Mode fromIndex(int i) {
            Mode[] v = values();
            if (i < 0 || i >= v.length) return STABILIZE_AND_LOCK;
            return v[i];
        }
    }

    private static final float DEG = (float) (180.0 / Math.PI);

    // --- configuration -----------------------------------------------------
    private volatile Mode mode = Mode.STABILIZE_AND_LOCK;
    private volatile float sensitivity = 0.65f;     // 0..1 -> prediction + bandwidth
    private volatile float recoveryDegPerSec = 240f; // auto-level recovery slew
    private volatile float leadMs = 34f;             // prediction horizon
    private volatile float thermalFactor = 0f;       // 0 cool .. 1 throttled
    private volatile float trimRollDeg = 0f;         // artistic offset
    private volatile boolean invertRoll = false;
    private volatile boolean predictionEnabled = true;

    private volatile float rollOffsetDeg = 0f;
    private volatile float pitchOffsetDeg = 0f;

    private volatile int displayRotation = Surface.ROTATION_0;

    // --- sensor state ------------------------------------------------------
    private final float[] rotMat = new float[9];
    private final float[] rotMatRemapped = new float[9];
    private final float[] orientation = new float[3];
    private final float[] gyro = new float[3];

    private final OneEuro rollFast = new OneEuro(3.2, 0.55, 1.0);
    private final OneEuro rollSlow = new OneEuro(0.32, 0.02, 0.4);
    private final OneEuro pitchFast = new OneEuro(3.0, 0.45, 1.0);
    private final OneEuro compFilter = new OneEuro(2.4, 0.30, 1.0);

    private long lastNs = 0L;
    private double unwrappedRoll = 0;
    private double unwrappedPitch = 0;
    private boolean haveFirst = false;

    private double fastRoll = 0;
    private double slowRoll = 0;
    private double fastPitch = 0;
    private double compOut = 0;
    private float velF = 0f;
    private float accF = 0f;
    private float pitchVelF = 0f;

    private volatile float measuredRoll = 0f;
    private volatile float measuredPitch = 0f;
    private volatile float gyroRate = 0f;

    private volatile FrameSolve solve = FrameSolve.neutral();

    private SensorManager sensorManager;
    private Sensor rotSensor;
    private Sensor gyroSensor;
    private boolean attached = false;

    // -----------------------------------------------------------------------

    public boolean attach(SensorManager sm, Handler handler) {
        detach();
        sensorManager = sm;
        rotSensor = sm.getDefaultSensor(Sensor.TYPE_GAME_ROTATION_VECTOR);
        if (rotSensor == null) rotSensor = sm.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR);
        gyroSensor = sm.getDefaultSensor(Sensor.TYPE_GYROSCOPE);
        if (rotSensor == null && gyroSensor == null) return false;
        if (rotSensor != null) sm.registerListener(this, rotSensor, SensorManager.SENSOR_DELAY_FASTEST, handler);
        if (gyroSensor != null) sm.registerListener(this, gyroSensor, SensorManager.SENSOR_DELAY_FASTEST, handler);
        attached = true;
        return true;
    }

    public void detach() {
        if (sensorManager != null && attached) {
            sensorManager.unregisterListener(this);
        }
        attached = false;
        haveFirst = false;
    }

    public boolean isAttached() {
        return attached;
    }

    // --- configuration -----------------------------------------------------

    public void setMode(Mode m) { this.mode = m; }
    public Mode getMode() { return mode; }

    public void setSensitivity(float s) { this.sensitivity = clamp(s, 0.05f, 1f); }
    public float getSensitivity() { return sensitivity; }

    public void setRecoveryDegPerSec(float v) { this.recoveryDegPerSec = clamp(v, 15f, 900f); }
    public float getRecovery() { return recoveryDegPerSec; }

    public void setLeadMs(float v) { this.leadMs = clamp(v, 0f, 120f); }
    public float getLeadMs() { return leadMs; }

    public void setPredictionEnabled(boolean b) { this.predictionEnabled = b; }

    public void setThermalFactor(float f) { this.thermalFactor = clamp(f, 0f, 1f); }
    public float getThermalFactor() { return thermalFactor; }

    public void setTrimRollDeg(float d) { this.trimRollDeg = clamp(d, -45f, 45f); }
    public float getTrimRollDeg() { return trimRollDeg; }

    public void setInvertRoll(boolean b) { this.invertRoll = b; }

    public void setDisplayRotation(int rotation) { this.displayRotation = rotation; }

    public void setCalibration(float rollOffset, float pitchOffset) {
        this.rollOffsetDeg = rollOffset;
        this.pitchOffsetDeg = pitchOffset;
    }

    public FrameSolve getSolve() { return solve; }
    public float getMeasuredRoll() { return measuredRoll; }
    public float getMeasuredPitch() { return measuredPitch; }
    public float getGyroRate() { return gyroRate; }

    public void resetLock() {
        compOut = 0;
        compFilter.reset(0);
    }

    // --- sensors -----------------------------------------------------------

    @Override
    public void onSensorChanged(SensorEvent event) {
        int type = event.sensor.getType();
        if (type == Sensor.TYPE_GYROSCOPE || type == Sensor.TYPE_GYROSCOPE_UNCALIBRATED) {
            gyro[0] = event.values[0];
            gyro[1] = event.values[1];
            gyro[2] = event.values[2];
            float amp = (float) Math.sqrt(gyro[0] * gyro[0] + gyro[1] * gyro[1] + gyro[2] * gyro[2]);
            gyroRate = amp * DEG;
            return;
        }
        if (type == Sensor.TYPE_GAME_ROTATION_VECTOR || type == Sensor.TYPE_ROTATION_VECTOR) {
            updateFromRotationVector(event);
        }
    }

    @Override
    public void onAccuracyChanged(Sensor sensor, int accuracy) {
        // Rotation vectors carry their own accuracy; nothing to do here.
    }

    private void updateFromRotationVector(SensorEvent event) {
        SensorManager.getRotationMatrixFromVector(rotMat, event.values);

        // World-up expressed in the raw device frame. Using the gravity plane
        // instead of Euler angles keeps the measure free of the gimbal-lock
        // singularity that Euler roll hits when the screen is vertical (i.e. in
        // every normal shooting posture).
        float wx = rotMat[6];
        float wy = rotMat[7];
        float wz = rotMat[8];

        // Display up / right axes expressed in device coordinates.
        float ux;
        float uy;
        float rx;
        float ry;
        switch (displayRotation) {
            case Surface.ROTATION_90:
                ux = 1f;
                uy = 0f;
                rx = 0f;
                ry = -1f;
                break;
            case Surface.ROTATION_180:
                ux = 0f;
                uy = -1f;
                rx = -1f;
                ry = 0f;
                break;
            case Surface.ROTATION_270:
                ux = -1f;
                uy = 0f;
                rx = 0f;
                ry = 1f;
                break;
            default:
                ux = 0f;
                uy = 1f;
                rx = 1f;
                ry = 0f;
                break;
        }

        // Level angle: how far the world horizon is rotated against the display.
        float levelAngle = (float) Math.toDegrees(Math.atan2(
                wx * rx + wy * ry, wx * ux + wy * uy));
        float rawRoll = wrap180(levelAngle - rollOffsetDeg - trimRollDeg);
        float rawPitch = (float) Math.toDegrees(Math.asin(clamp(-wz, -1f, 1f))) - pitchOffsetDeg;
        rawPitch = wrap180(rawPitch);

        measuredRoll = rawRoll;
        measuredPitch = rawPitch;

        long ns = event.timestamp;
        float dt = lastNs == 0 ? 0f : (ns - lastNs) / 1_000_000_000f;
        lastNs = ns;
        if (dt <= 0f || dt > 0.4f) dt = 0.005f;

        if (!haveFirst) {
            unwrappedRoll = rawRoll;
            unwrappedPitch = rawPitch;
            lastRawRoll = rawRoll;
            lastRawPitch = rawPitch;
            lastAngle = unwrappedRoll;
            lastPitchAngle = unwrappedPitch;
            rollFast.reset(rawRoll);
            rollSlow.reset(rawRoll);
            pitchFast.reset(rawPitch);
            compFilter.reset(0);
            haveFirst = true;
            return;
        }

        // Unwrap: keep accumulating so a 360 barrel roll stays continuous.
        unwrappedRoll += wrap180(rawRoll - lastRawRoll);
        unwrappedPitch += wrap180(rawPitch - lastRawPitch);
        lastRawRoll = rawRoll;
        lastRawPitch = rawPitch;

        fastRoll = rollFast.filter(unwrappedRoll, dt);
        slowRoll = rollSlow.filter(unwrappedRoll, dt);
        fastPitch = pitchFast.filter(unwrappedPitch, dt);

        float instantVel = (float) ((unwrappedRoll - lastAngle) / dt);
        lastAngle = unwrappedRoll;
        if (Float.isFinite(instantVel) && Math.abs(instantVel) < 2500f) {
            velF += (instantVel - velF) * 0.30f;
            accF += (((instantVel - lastInstantVel) / dt) - accF) * 0.12f;
            lastInstantVel = instantVel;
        }
        float instantPitchVel = (float) ((unwrappedPitch - lastPitchAngle) / dt);
        lastPitchAngle = unwrappedPitch;
        if (Float.isFinite(instantPitchVel) && Math.abs(instantPitchVel) < 2500f) {
            pitchVelF += (instantPitchVel - pitchVelF) * 0.20f;
        }

        publish(dt);
    }

    private float lastRawRoll = 0f;
    private float lastRawPitch = 0f;
    private double lastAngle = 0;
    private double lastPitchAngle = 0;
    private float lastInstantVel = 0f;

    private void publish(float dt) {
        Mode m = mode;
        boolean pred = predictionEnabled;

        float tilt = (float) unwrappedRoll;

        // Thermal throttling reduces the prediction horizon and tightens smoothing,
        // never the lock itself.
        float heat = thermalFactor;
        float lead = pred ? (leadMs / 1000f) * (0.45f + 0.55f * sensitivity) * (1f - 0.55f * heat) : 0f;
        float predicted = tilt;
        if (lead > 0f) {
            predicted = tilt + velF * lead + 0.5f * accF * lead * lead;
            float d = predicted - tilt;
            if (d > 22f) predicted = tilt + 22f;
            if (d < -22f) predicted = tilt - 22f;
        }

        float target;
        switch (m) {
            case OFF:
                target = 0f;
                break;
            case STABILIZATION:
                // remove only the jitter band: deliberate slow tilts stay with the operator
                target = -(predicted - (float) slowRoll);
                break;
            case HORIZON_LOCK:
            case STABILIZE_AND_LOCK:
            default:
                // Sampling rotation of -levelAngle cancels the tilt exactly. The image
                // on screen rotates by +theta, so theta = -levelAngle keeps it level.
                target = -predicted;
                break;
        }

        // Output smoothing: crisp in lock, softer in pure stabilization.
        float cutoff = m == Mode.STABILIZATION ? 1.8f : 6.5f;
        cutoff *= (1f - 0.45f * heat);
        if (Math.abs(target - compOut) > 24f) {
            compFilter.reset(compOut);
        }
        double smoothed = compFilter.filter(target, dt);
        if (m == Mode.OFF) {
            smoothed = 0;
        }

        // Recovery slew: only limits large excursions, never fine tracking and never
        // an aggressive roll. Fast motion bypasses the slew so barrel rolls stay locked.
        float err = (float) (smoothed - compOut);
        float maxStep = recoveryDegPerSec * Math.max(dt, 0.001f);
        boolean aggressive = Math.abs(velF) > 30f || Math.abs(err) > 150f;
        if (!aggressive && Math.abs(err) > 1.5f) {
            compOut += clamp(err, -maxStep, maxStep);
        } else {
            compOut = smoothed;
        }

        float applied = (float) compOut;
        if (invertRoll) applied = -applied;

        float drift = wrap180(tilt + applied);
        float quality = clamp(1f - Math.abs(drift) / 3f, 0f, 1f);
        boolean engaged = Math.abs(drift) < 0.35f && m != Mode.OFF;

        float shift = 0f;
        if (m != Mode.OFF) {
            shift = clamp((float) Math.tan(Math.toRadians(measuredPitch)) * 0.055f, -0.05f, 0.05f);
        }

        solve = new FrameSolve(
                System.nanoTime(),
                wrap180(tilt),
                applied,
                (float) unwrappedPitch,
                velF,
                pitchVelF,
                accF,
                drift,
                quality,
                shift,
                engaged,
                m);
    }

    // --- helpers -----------------------------------------------------------

    static float wrap180(float a) {
        while (a > 180f) a -= 360f;
        while (a < -180f) a += 360f;
        return a;
    }

    static float clamp(float v, float lo, float hi) {
        return v < lo ? lo : (v > hi ? hi : v);
    }
}
