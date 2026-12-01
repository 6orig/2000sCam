# 2000sCam — Material You 1:1 Retro Pro Camera + Real Neural GAN AI & 360° Horizon Lock

A flagship **1:1 square retro-pro camera & video app** combining early-2000s digicam optics with **Google Material You (M3 Expressive)** UI, **Optical-Feel 30x–100x Telephoto Zoom**, **On-Device 477-Layer `RRDN-GAN` Real Neural Super-Resolution**, **360° Horizon Lock Stabilization**, and **1:1 Video Mode with Motorized Slow Zoom**.

---

## Download Android APK (`v2.0.0`)

* **Direct APK Download (`releases/2000sCam.apk`):**
  **[Download `2000sCam.apk` (Direct Raw Binary)](https://raw.githubusercontent.com/6orig/2000sCam/arena/c9f76309-2000scam/releases/2000sCam.apk)**
* **GitHub Repository File Page:**
  **[View `releases/2000sCam.apk` on GitHub](https://github.com/6orig/2000sCam/blob/arena/c9f76309-2000scam/releases/2000sCam.apk)**
* **Root Mirror:** [`2000sCam.apk`](./2000sCam.apk)

---

## Flagship Features

* **Optical-Feel `30x–100x` Telephoto + Real On-Device `RRDN-GAN` Neural AI Enhancer:**
  * **Live Optical Viewfinder (`30x–100x`):** Requests **4K UHD (`3840×2160`)** sensor resolution + native hardware optical zoom, pairs **60fps IMU Gyroscope Optical OIS "Zoom Lock"** to absorb hand tremor, and renders **16-Tap GPU Catmull-Rom Bicubic + Directional Structure-Tensor RAISR Edge Reconstruction** with zero pixelation.
  * **Real Pretrained Deep Neural Networks (100% Offline on Mobile WebGL GPU):** Bundles **TensorFlow.js WebGL** + **477-Layer `RRDN-GANS x4`** (Generative Adversarial Residual-in-Residual Dense Network trained on DIV2K with VGG Perceptual + Adversarial Loss) + **24-Layer `ESRGAN-RDN x4`** (cascaded `16x` two-stage neural pyramid at `50x–100x`!) preceded by **6-Frame Sub-Pixel Handheld Burst Alignment** and **YCbCr Luminance-Guided Optical Fusion**.
* **360° Horizon Lock Mode (`0.0°` Steady Without Rotation):**
  * Fuses native Android hardware **`SensorManager` (`TYPE_GRAVITY` + `TYPE_GYROSCOPE` at `SENSOR_DELAY_GAME`)** via a wrap-safe 60Hz complementary filter and counter-rotates the `1:1` camera shader around the optical axis with a continuous `1.42x` inscribed circle guard—keeping photos and recorded videos **100% level and stable without rotation** even as you tilt or spin the phone `360°`.
* **Pure Material You (M3 Expressive) UI & Adaptive Icons:** Zero frosted-glass blur; solid M3 tonal containers, dynamic live-viewfinder color extraction, Material Symbols rounded SVG icons, and Android 12–15 Adaptive + Monochrome launcher icons.
* **1:1 Video Mode with Motorized Slow Zoom:** Record `1:1` videos (`Movies/2000sCam`) with live Horizon Lock, Quartz date stamp, and camcorder **Servo Slow Zoom (`W −` / `+ T`)**.

---

## Rebuild the APK

```bash
python3 scripts/build_apk.py
```
