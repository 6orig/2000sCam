# 2000sCam ("CyberGlass") 📸✨

A 2000s retro point-and-shoot digicam app that fuses **early-2000s CCD/CMOS hardware & optical physics** with a precision **Pro-Camera Workflow** crafted in **Apple Liquid Glass** and **Material You (M3 Expressive)**.

---

## 📲 Download Android APK

* **Direct APK Download (`releases/2000sCam.apk`):**
  👉 **[Download `2000sCam.apk` (Direct Raw Binary)](https://github.com/6orig/2000sCam/raw/arena/c9f76309-2000scam/releases/2000sCam.apk)**
* **GitHub Repository File Page:**
  👉 **[View `releases/2000sCam.apk` on GitHub](https://github.com/6orig/2000sCam/blob/arena/c9f76309-2000scam/releases/2000sCam.apk)**
* **Root Mirror:** [`2000sCam.apk`](./2000sCam.apk)

> **Android Compatibility:** Android 7.0 – Android 15 (`minSdkVersion 24`, `targetSdkVersion 34`), 4-byte `zipalign`ed, signed with APK Signature Scheme **v2 + v3**. Supports live rear/front hardware camera (`WebRTC` + `Camera` permission grant), tactile haptics, and direct Scoped Storage export to `DCIM/2000sCam` in Android Gallery.

---

## 📖 Product & UI/UX Design Specification

See the complete four-part specification in **[`docs/PRODUCT_SPECIFICATION.md`](./docs/PRODUCT_SPECIFICATION.md)**:
1. **2000s Camera Hardware & Photo Capture** — Brushed metal & glossy polycarbonate shells, mechanical sliding lens covers, 115k-dot TFT LCDs, physical mode dials, AA battery / SD card ergonomics, small CCD/CMOS sensors, direct Xenon flash, contrast-AF hunting/shutter lag, and early hardware JPEG compression.
2. **2000s Photo Look & How the Effects Happen** — Hardware physics + GPU shader emulation for blown-out flash highlights & dark moody inverse-square backgrounds, quirky color casts, lateral chromatic aberration & purple haloing, soft compact zoom lenses, shadow luma/chroma grain, slow-sync motion blur, and glowing quartz LED date stamps.
3. **Apple Liquid Glass + Material You + Pro Camera UI** — Dynamic specular refractive glass capsules, live viewfinder HCT color extraction, expressive squircle morphing, unobstructed 4:3 viewfinder, live RGB/Luma histogram, Sobel focus peaking, 98% IRE zebras, and EV/ISO/Shutter/WB micro-dials.
4. **Deep Photo Customization Controls** — Full fine-tunable studio for Xenon flash power/falloff/harshness/red-eye, vintage sensor chips (`0.3MP VGA` to `7.1MP CCD`), 6 color profiles, soft lens/CA/vignette, shutter lag & motion trails, quartz date stamp typography/glow/placement, and custom camera presets.

---

## 🛠️ Rebuild the APK

```bash
python3 scripts/build_apk.py
```
