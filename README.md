# 2000sCam — Material You 1:1 Retro Pro Camera

A sleek **1:1 retro-pro camera & video app** blending early-2000s CCD/CMOS digicam optics with a smooth, responsive **Google Material You (Material 3 Expressive)** workflow, **0.5x–100x Hold-to-Slide Zoom**, **>30x AI Super-Resolution**, and **Video Mode with Motorized Slow Zoom**.

---

## Download Android APK

* **Direct APK Download (`releases/2000sCam.apk`):**
  **[Download `2000sCam.apk` (Direct Raw Binary)](https://github.com/6orig/2000sCam/raw/arena/c9f76309-2000scam/releases/2000sCam.apk)**
* **GitHub Repository File Page:**
  **[View `releases/2000sCam.apk` on GitHub](https://github.com/6orig/2000sCam/blob/arena/c9f76309-2000scam/releases/2000sCam.apk)**
* **Root Mirror:** [`2000sCam.apk`](./2000sCam.apk)

---

## Key Highlights

* **Pure Material You (Material 3 Expressive) UI:** Dynamic HCT/HSL tonal color extraction from the live viewfinder, solid tonal surface hierarchy (`surfaceContainerLow` through `surfaceContainerHighest`), expressive active squircle pills, crisp Material Symbols rounded SVG icons, and Android 12–15 Adaptive + Monochrome themed launcher icons.
* **True 1:1 Square Camera & Video:** Aspect-corrected `1:1` center-crop WebGL ISP pipeline (`960×960` 60fps viewfinder, `1080×1080` JPEG capture, `720×720` 30fps video recording) with zero stretching across portrait or landscape camera sensors.
* **Hold-to-Slide Continuous Zoom (`0.5x` – `100x`) + Pinch-to-Zoom:** Tap quick stops (`0.5x`, `1x`, `2x`, `5x`, `10x`, `30x`, `100x`) or **press, hold, and slide** smoothly across the full logarithmic ruler from `0.5x` ultra-wide to `100x` super-telephoto with haptic detents and a `>12x` Picture-in-Picture framing guide.
* **>30x AI Super-Resolution Engine:** Automatically engages above `30x` (`30.1x–100x`) with real-time directional edge-guided shader clarity plus a multi-stage capture pipeline (edge-preserving bilateral de-blocking + Sobel structure-gradient edge reconstruction + local micro-contrast recovery) and a **Hold-to-Compare Raw vs AI** toggle in the Gallery.
* **1:1 Video Mode with Motorized Slow Zoom:** Record `1:1` retro digicam videos with live Quartz date stamp burn-in and smooth camcorder-style **Servo Slow Zoom (`W −` / `+ T`)** at selectable `0.5×`, `1×`, and `2×` crawl speeds, saved directly to `Movies/2000sCam` on Android.

---

## Rebuild the APK

```bash
python3 scripts/build_apk.py
```
