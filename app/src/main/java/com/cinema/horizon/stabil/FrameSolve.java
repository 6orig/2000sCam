package com.cinema.horizon.stabil;

/**
 * Immutable snapshot of one solved frame. Published from the sensor thread and
 * consumed lock-free by the DSP render thread and the UI.
 */
public final class FrameSolve {

    public final long timeNs;
    public final float rollDeg;        // measured device tilt (unwrapped, wrapped for display)
    public final float compDeg;        // rotation applied to the image, degrees
    public final float pitchDeg;       // measured pitch, degrees
    public final float rollVel;        // deg / s
    public final float pitchVel;       // deg / s
    public final float rollAcc;        // deg / s^2
    public final float driftDeg;       // residual horizon error after compensation
    public final float lockQuality;    // 0..1
    public final float shiftY;         // normalized vertical keystone shift
    public final boolean engaged;      // lock within dead-band
    public final Stabilizer.Mode mode;

    public FrameSolve(long timeNs, float rollDeg, float compDeg, float pitchDeg,
                      float rollVel, float pitchVel, float rollAcc, float driftDeg,
                      float lockQuality, float shiftY, boolean engaged, Stabilizer.Mode mode) {
        this.timeNs = timeNs;
        this.rollDeg = rollDeg;
        this.compDeg = compDeg;
        this.pitchDeg = pitchDeg;
        this.rollVel = rollVel;
        this.pitchVel = pitchVel;
        this.rollAcc = rollAcc;
        this.driftDeg = driftDeg;
        this.lockQuality = lockQuality;
        this.shiftY = shiftY;
        this.engaged = engaged;
        this.mode = mode;
    }

    public static FrameSolve neutral() {
        return new FrameSolve(0L, 0f, 0f, 0f, 0f, 0f, 0f, 0f, 1f, 0f, true,
                Stabilizer.Mode.STABILIZE_AND_LOCK);
    }

    @Override
    public String toString() {
        return "Solve(roll=" + rollDeg + ", comp=" + compDeg + ", drift=" + driftDeg + ")";
    }
}
