# HLcam — 360° Horizon Lock Material You Camera (`com.hlcam.app`)

**HLcam** is an Android computational camera application built around **S26 Ultra-grade 360° Horizon Lock**, **true multi-lens optical switching (0.6× Ultrawide to 10× Telephoto)**, **German Rangefinder & Swedish Medium-Format inspired optical color science**, **customizable Video Servo Zoom Speed & Smoothness**, **free keyless REAL AI Photo Enhancement**, and a **built-in free keyless Multimodal AI Chatbot** — designed in **Google Material You (Material Design 3 + Android 12–16 Wallpaper Monet Dynamic Color)**.

---

## Core Features

### 1. S26 Ultra-Grade 360° Horizon Lock (Zero-Mistake Quaternion + Gyro Fusion)
- **Native 200Hz–500Hz 6-DOF Sensor Fusion**: Uses Android `TYPE_GAME_ROTATION_VECTOR` hardware quaternions fused with `TYPE_GYROSCOPE` (`HIGH_SAMPLING_RATE_SENSORS`) and `TYPE_GRAVITY` in a continuous unwrapped angular domain (`-∞ .. +∞`), eliminating ±90° gimbal lock, ±180° flips, and 360° wrap snaps across unlimited full rotations.
- **Pitch-Flat Singularity & Shake Guards**: Smoothly weights gravity confidence when tilting flat and rejects linear hand-shake acceleration spikes.
- **Zero-Black-Border Inscribed-Circle Geometry**: Guarantees zero black corners and zero FOV pumping across every rotation angle from `0°` to `360°`.
- **Three Intelligent 360° Modes**:
  - **`AUTO` (Real-Time Rotation Scanner)**: Continuously scans angular velocity (`°/s`) and angular acceleration (`°/s²`), classifying live movement into **`SLOW`** (`< 18°/s`), **`NORMAL`** (`18°/s – 95°/s`), or **`FAST`** (`> 95°/s` or whip spikes) with smooth hysteresis.
  - **`FAST`**: Instant zero-lag whip-rotation lock with `18ms` gyroscope pipeline latency lookahead.
  - **`SMOOTH`**: Critically-damped 2nd-order cinema gimbal spring-damper (`ζ = 1.0`) + pitch/yaw translational micro-shake EIS.

### 2. 0.6× to 10.0× Optical Multi-Lens Switching & Logarithmic Slider
- Perceptual logarithmic **Material You Zoom Slider (`0.6×` – `10.0×`)**, focal stop pills (`0.6x UW`, `1x`, `2x`, `5x TELE`, `10x`), and two-finger pinch-to-zoom.
- **Real Physical Lens Switching**:
  - **`0.6×` (`< 1.0×`)**: Switches to the phone's physical **Ultrawide** camera (~13mm eq) via Android `CameraManager` focal-length discovery & WebRTC `deviceId` / logical `CONTROL_ZOOM_RATIO`.
  - **`1.0×` – `5.0×`**: Uses the **Main Wide** sensor (~24mm eq).
  - **`> 5.0×` – `10.0×`**: Switches to the phone's physical **Telephoto / Periscope** camera (~70–120mm eq) with GPU crossfade handoff.

### 3. Photo Mode — Heritage Optical Color-Science Presets
Real-time 60fps WebGL GPU shader presets (trademark-clean heritage color profiles inspired by classic German Rangefinder & Swedish Medium-Format optics):
- **Standard** (Neutral Reference)
- **M-Authentic** *(Wetzlar Rangefinder Classic — deep shadow toe, crisp micro-acuity, natural cos⁴ vignette)*
- **M-Vibrant** *(Wetzlar Chrome Vivid — rich crimson reds & cobalt skies)*
- **M-Monochrom** *(Wetzlar Silver Halide B&W — optical red-yellow filter response & fine silver grain)*
- **HNCS Natural** *(Nordic Medium-Format — creamy highlight roll-off, golden-amber skin fidelity, cerulean sky separation)*
- **Nordic Gold** *(Medium-Format XPan Cinema — warm golden highlights & subtle emerald-teal shadow depth)*

### 4. Video Mode — Cinema Power-Zoom Speed & Smoothness
- Dedicated **Zoom Speed** (`0.25x/s` crawl to `5.0x/s` snap) and **Zoom Smoothness** (`0%` linear direct to `100%` velvet S-curve inertia) sliders operating in perceptual log-zoom space, plus **`W− / +T`** press-and-hold power-zoom rockers and 60fps Horizon-Locked video recording saved directly to Android `Movies/HLcam`.

### 5. Free Keyless REAL AI Photo Enhancer + Multimodal AI Chatbot
- **Dual-Engine Real AI Photo Studio**:
  1. **On-Device Pre-Trained `DIV2K RDN-ESRGAN` Deep Convolutional Neural Network** (`Fast D2-G64` & `Pro D10-G64` 10-block Residual Dense Networks) running real WebGL GPU tensor convolutions across Hann-feathered overlapping tiles for genuine 2× super-resolution & noise removal (works 100% offline, zero API key).
  2. **Keyless Cloud Multimodal Vision AI Scene Mastering** (analyzes lighting, color cast, dynamic range, and applies adaptive HDR shadow/highlight recovery) with an interactive **Before / After Split Comparison Slider**.
- **AI Chat Tab (After Photo & Video)**: Free keyless conversational & Vision AI assistant supporting multi-turn chat in any language and direct photo attachment critique.

### 6. Full Google Material You (Material Design 3)
- Native Android 12–16 **System Wallpaper Dynamic Color (`Monet`)** extraction (`system_accent1..3` & `system_neutral1..2`), Android 13+ **Monochrome Themed Launcher Icon**, M3 Expressive components, Light/Dark/System themes, and hardware haptic ticks.

---

## Building the Signed Android APK

```bash
python3 scripts/build_apk.py
```

Outputs a 4-byte zipaligned, V1 + V2 + V3 signed Android package at `HLcam.apk` and `releases/HLcam.apk`.
