package com.cinema.horizon.stabil;

import android.content.ContentValues;
import android.content.Context;
import android.net.Uri;
import android.os.Environment;
import android.provider.MediaStore;

import java.io.IOException;
import java.io.OutputStream;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.Locale;

/**
 * Rolling telemetry: rotational velocity, per-frame horizon drift and thermal state.
 * Fixed-size ring buffers, no allocation on the sensor/DSP threads.
 */
public final class Telemetry {

    public static final int CAP = 900; // ~15 s at 60 fps

    private final float[] rollVel = new float[CAP];
    private final float[] pitchVel = new float[CAP];
    private final float[] drift = new float[CAP];
    private final float[] thermal = new float[CAP];
    private final long[] stamp = new long[CAP];
    private int head = 0;
    private int count = 0;

    private final ArrayList<float[]> frameLog = new ArrayList<>();
    private static final int FRAME_LOG_CAP = 18000; // 5 min at 60 fps

    private float peakRollVel = 0f;
    private float worstDrift = 0f;
    private long logStartNs = 0L;

    public synchronized void addSample(long ns, float rollVelDeg, float pitchVelDeg,
                                       float driftDeg, float thermalLevel) {
        rollVel[head] = rollVelDeg;
        pitchVel[head] = pitchVelDeg;
        drift[head] = driftDeg;
        thermal[head] = thermalLevel;
        stamp[head] = ns;
        head = (head + 1) % CAP;
        if (count < CAP) count++;

        peakRollVel = Math.max(peakRollVel * 0.9995f, Math.abs(rollVelDeg));
        worstDrift = Math.max(worstDrift * 0.9997f, Math.abs(driftDeg));
    }

    public synchronized void logFrame(long ns, float rollDeg, float driftDeg,
                                      float gain, float thermalLevel) {
        if (logStartNs == 0L) logStartNs = ns;
        if (frameLog.size() < FRAME_LOG_CAP) {
            frameLog.add(new float[]{
                    (ns - logStartNs) / 1_000_000f,
                    rollDeg, driftDeg, gain, thermalLevel
            });
        }
    }

    /** Copies the newest samples in chronological order; returns how many were written. */
    public synchronized int copySeries(float[] outRollVel, float[] outPitchVel,
                                       float[] outDrift, float[] outThermal, int max) {
        int n = Math.min(count, max);
        int start = (head - n + CAP) % CAP;
        for (int i = 0; i < n; i++) {
            int idx = (start + i) % CAP;
            outRollVel[i] = rollVel[idx];
            outPitchVel[i] = pitchVel[idx];
            outDrift[i] = drift[idx];
            outThermal[i] = thermal[idx];
        }
        return n;
    }

    public synchronized int size() {
        return count;
    }

    public synchronized float peakRollVelocity() {
        return peakRollVel;
    }

    public synchronized float worstDriftDeg() {
        return worstDrift;
    }

    public synchronized int frameLogSize() {
        return frameLog.size();
    }

    public synchronized void clear() {
        head = 0;
        count = 0;
        frameLog.clear();
        peakRollVel = 0;
        worstDrift = 0;
        logStartNs = 0L;
    }

    /** Writes a CSV into Downloads/HorizonLock and returns its content Uri. */
    public synchronized Uri exportCsv(Context context) throws IOException {
        String name = "horizon_telemetry_"
                + new SimpleDateFormat("yyyyMMdd_HHmmss", Locale.US).format(new Date()) + ".csv";
        StringBuilder sb = new StringBuilder(4096);
        sb.append("t_ms,roll_deg,drift_deg,deflicker_gain,thermal\n");
        for (float[] f : frameLog) {
            sb.append(String.format(Locale.US, "%.2f,%.4f,%.4f,%.4f,%.3f%n",
                    f[0], f[1], f[2], f[3], f[4]));
        }
        ContentValues cv = new ContentValues();
        cv.put(MediaStore.Downloads.DISPLAY_NAME, name);
        cv.put(MediaStore.Downloads.MIME_TYPE, "text/csv");
        cv.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/HorizonLock");
        Uri uri = context.getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv);
        if (uri == null) throw new IOException("Could not create the telemetry download entry.");
        try (OutputStream os = context.getContentResolver().openOutputStream(uri)) {
            if (os == null) throw new IOException("Could not open the telemetry output stream.");
            os.write(sb.toString().getBytes());
            os.flush();
        }
        return uri;
    }
}
