# Horizon Lock — Open Gate Gimbal Camera

An Android camera built around one rule: **the horizon never moves.**

A sensor-fused lock engine drives a single-pass GPU rotation stage, so every frame
that reaches the screen or the encoder is already horizon-corrected — no post
stabilisation, no extra copies, no rolling-shutter smear.

## Pipeline

```
 camera (Camera2, logical rear camera)
        │  OES texture
        ▼
  ┌──────────────── DSP thread (HorizonDSP) ────────────────┐
  │  rotation + boundary fit + deflicker + vignette         │
  │  in ONE fragment pass  →  preview surface               │
  │                        →  HEVC encoder surface          │
  └────────────────────────────────────────────────────────┘
        ▲
        │  FrameSolve (roll, pitch, comp, drift, velocity)
  ┌─────┴───────── sensor thread (200 Hz) ──────────────────┐
  │ game rotation vector → gravity-remapped Euler           │
  │ → unwrap (360° capable) → One-Euro fast/slow bands      │
  │ → velocity + acceleration → predictive lead            │
  │ → lock controller (recovery slew) → thermal scaling     │
  └─────────────────────────────────────────────────────────┘
```

### Stabilization modes
1. **Stabilization** — cancels high-frequency jitter, keeps deliberate camera moves.
2. **Horizon Lock** — absolute world lock, including 360° barrel rolls.
3. **Stab + Lock** — both, lock bandwidth plus jitter rejection.

### Hardware / optics
* Three rear lenses surfaced as chips: **ultra-wide / main / telephoto**.
  * Xiaomi 15 profile: `0.6× · 1.0× · 2.6×`
  * Xiaomi 17 profile: `0.7× · 1.0× · 2.6×`
  * Any other body: ratios are derived from the 35 mm-equivalent focal lengths reported by Camera2.
* Zoom rail spans ultra-wide → limit. At **≥ 2.6×** the logical camera hands the
  stream to the telephoto module automatically; the HUD switches to `TELE`.
* **Zoom limit is user controlled in Settings; default 2.5×.** Choosing the
  telephoto chip raises the limit so the optical path can engage.

### Image integrity
* Single-fetch rotation shader with two boundary policies:
  * *cover* (auto margin, no black corners) and
  * *zero-crop rotation* (full field of view, mirrored edge fold).
* **Deflicker**: fast/slow luminance ratio drives a bounded per-frame gain.
* **Vignette compensation**: radial lift that grows with the applied tilt.
* **Open Gate**: 4:3 full-sensor framing for both stills and 3840×2880 HEVC video.
* **RAW**: `RAW_SENSOR` → `DngCreator` → DNG in `Pictures/HorizonLock`.

### Calibration & telemetry
* 3-stage automated calibration: reference plane → horizon reference → gyro zero-rate bias.
* Live roll / pitch velocity chart, per-frame drift log, thermal throttle meter.
* CSV export of every rendered frame (`t_ms, roll, drift, gain, thermal`).
* Thermal status scales prediction horizon and filter bandwidth (never the lock).

### Liquid Glass HUD
The floating bar is built from three real layers: a down-sampled capture of the live
camera strip behind it, an AGSL `RuntimeShader` that refracts that strip with
per-channel dispersion, and a finish pass with volumetric tint, specular dome,
chromatic rim and a light bloom that tracks device tilt.

## Build

The APK is produced by GitHub Actions (`.github/workflows/build-apk.yml`): JDK 17,
Android SDK 35, Gradle 8.9, signed release + debug APK attached to a release.

```bash
gradle :app:assembleRelease
```

`minSdk 29 · targetSdk 35 · no third-party dependencies`.
