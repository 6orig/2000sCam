package com.cinema.horizon.stabil;

/**
 * One Euro filter: low latency at speed, strong smoothing at rest. Used for both
 * the angle estimate and the output compensation so the lock never feels sluggish.
 */
final class OneEuro {

    private final double minCutoff;
    private final double beta;
    private final double dCutoff;

    private boolean primed;
    private double xPrev;
    private double dxPrev;

    OneEuro(double minCutoff, double beta, double dCutoff) {
        this.minCutoff = minCutoff;
        this.beta = beta;
        this.dCutoff = dCutoff;
    }

    void reset(double x) {
        primed = true;
        xPrev = x;
        dxPrev = 0;
    }

    double filter(double x, double dt) {
        if (!primed || dt <= 0 || dt > 0.5) {
            reset(x);
            return x;
        }
        double dx = (x - xPrev) / dt;
        double aD = alpha(dCutoff, dt);
        dxPrev = dx * aD + dxPrev * (1.0 - aD);

        double cutoff = minCutoff + beta * Math.abs(dxPrev);
        double a = alpha(cutoff, dt);
        double xHat = x * a + xPrev * (1.0 - a);
        xPrev = xHat;
        return xHat;
    }

    private static double alpha(double cutoff, double dt) {
        double tau = 1.0 / (2.0 * Math.PI * cutoff);
        return 1.0 / (1.0 + tau / dt);
    }
}
