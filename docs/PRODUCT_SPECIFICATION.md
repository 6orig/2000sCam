# 2000sCam ("CyberGlass") — Product & UI/UX Design Specification

**Product Vision:** **2000sCam** is a precision retro-digital camera application that captures the raw, unvarnished nostalgia of early-2000s consumer point-and-shoot digicams (2000–2007) while elevating the shooting experience through a modern, zero-clutter **Pro-Camera Workflow** built on **Apple Liquid Glass** optical surfaces and **Material You (M3 Expressive)** dynamic color intelligence.

---

## 1. 2000s Camera Hardware & Photo Capture

### 1.1 Industrial Design & Physical Form Factor (2000–2007 Digicams)
Early-2000s compact digital cameras—exemplified by icons like the Sony Cyber-shot DSC-P10/T1, Canon PowerShot Digital ELPH / IXUS, Casio Exilim EX-Z4, Nikon Coolpix 3100, and Fujifilm FinePix F-series—occupied a unique industrial-design era bridging late-90s precision micro-electronics and Y2K futurism:

* **Brushed Metal & Glossy Polycarbonate Shells:**
  * *Flagship Ultra-Compacts:* Cold-to-the-touch stamped aluminum, magnesium-alloy, or titanium-anodized silver faceplates finished with horizontal hairline brushing, diamond-cut chrome bevels, exposed micro-Phillips chassis screws, and embossed chrome logotypes (`4.0 MEGA PIXELS`, `3x OPTICAL ZOOM`, `SUPER HAD CCD`).
  * *Entry & Youth Compacts:* Thick, rounded injection-molded ABS/polycarbonate shells coated in metallic champagne silver, pearl white, candy blue, or glossy piano black, accented with mirror-plated plastic rings around the lens barrel and wrist-strap lugs.
* **Sliding Lens Covers & Telescoping Barrels:**
  * Many iconic pocketsize models featured a **tactile horizontal or vertical sliding metal lens barrier** mounted on ball-bearing detents. Snapping the cover open mechanically actuated a micro-switch that powered on the camera, played a synthesized polyphonic startup chime, and illuminated the rear LCD—eliminating external lens caps.
  * Non-periscope models extended a multi-stage telescoping zoom cylinder (`f = 5.8–17.4mm 1:2.8–4.9`) accompanied by high-pitched DC micro-gearbox whine.
* **Tiny, Low-Resolution Rear LCDs & Optical Viewfinders:**
  * Rear previews relied on tiny **1.5-inch to 2.5-inch 4:3 TFT LCD panels** with sparse `65,000` to `115,000` dot resolutions (~`280×220` pixels), low refresh rates (15–24 fps), narrow viewing cones that inverted or solarized when tilted, anti-glare plastic windows prone to pocket scuffs, and chunky bitmap On-Screen Display (OSD) icons rendered in neon green, cyan, yellow, and red.
  * Because bright sunlight washed out early backlights, bodies retained a tiny coupled **optical real-image tunnel viewfinder** flanked by two physical bi-color LEDs (blinking amber while charging the flash capacitor or hunting focus; solid green on AF/AE lock).
* **Physical Mode Dials & Micro-Controls:**
  * Top plates or rear thumb-rests featured **knurled physical mode dials** with crisp mechanical detents cycling between `Auto` (green camera), `P` (Program), `SCN` (Twilight Portrait / Party), `M` (Manual exposure on prosumer compacts), `320×240 Movie`, and `Playback`.
  * A two-stage chrome shutter release (half-press mechanical spring stop for AF/AE lock; full-press actuation) sat concentric with or beside a spring-loaded `W <-> T` zoom rocker, paired with a miniature 4-way D-pad mapped to `Flash` (lightning bolt), `Macro` (tulip icon), `Self-Timer` (10s LED blink), and `DISP` (OSD overlay toggle).
* **AA Battery & Removable Flash Media Aesthetics:**
  * Hinged, spring-latched bottom battery doors housed **two heavy AA Alkaline or NiMH rechargeable cells** (giving the grip asymmetric heft and notorious mid-party low-battery shutdowns) alongside early low-capacity flash media—**16 MB to 512 MB blue SD cards**, **purple Sony Memory Stick Duo**, **Olympus/Fuji xD-Picture Cards**, or **CompactFlash**—forcing photographers to ration a strict `[ 048 ]` remaining-shots counter.

### 1.2 Hardware Photo Capture Mechanics
* **Small CCD & Early CMOS Sensors:**
  * Most 2000–2006 digicams used tiny **`1/3.2"`, `1/2.7"`, `1/2.5"`, or `1/1.8"` Interline-Transfer CCD sensors** (2.0 MP to 7.1 MP), while budget cameras and early camera phones used **`1/4"` VGA (0.3 MP) to 1.3 MP passive-pixel CMOS sensors**.
  * With tiny photodiode wells (`2.2µm–3.4µm` pitch) and 10-to-12-bit ADCs, native dynamic range topped out around **7.0 to 8.5 stops** (versus 14+ computational HDR stops today). CCDs read charge globally down vertical shift registers—producing zero rolling-shutter skew, punchy pixel-level color separation, and occasional **vertical highlight smear** columns when bright light overflowed the vertical transfer registers.
* **Direct On-Camera Xenon Flash:**
  * Unlike modern smartphones that use weak continuous dual-tone LEDs paired with multi-frame night stacking, 2000s digicams discharged a **280V–330V electrolytic capacitor through a miniature glass Xenon strobe tube** positioned just 15–25 mm from the lens axis.
  * The ~`1/2000s` xenon arc delivered intense, crisp `~6000K` daylight illumination that froze foreground action instantaneously while obeying strict inverse-square falloff ($E \propto 1/d^2$).
* **Slower Contrast-Detect Autofocus & Shutter Lag:**
  * Lacking phase-detection pixels, the camera stepped its focusing lens group forward and backward across focal planes while evaluating high-frequency luminance contrast at 15–30 Hz across 1, 3, or 5 center AF zones.
  * Combined with sensor purge cycles (switching from live preview binning to full-resolution readout) and AE/flash pre-metering pulses, **total shutter lag spanned 180 ms to 550 ms**—turning stiff poses into candid half-blinks, mid-laugh expressions, and spontaneous kinetic framing.
* **Early Hardware ASIC JPEG Compression:**
  * Fixed-function hardware ISPs processed **single-exposure frames** in tight RAM buffers (`8–16 MB` SDRAM). Images underwent rigid gamma curves, coarse `3×3` hardware sharpening, `YCbCr 4:2:0` or `4:2:2` chroma subsampling, and aggressive `8×8` Discrete Cosine Transform (DCT) quantization into 8-bit sRGB `DCF 1.0` JPEGs (`DSC00142.JPG`) sized to fit dozens of photos onto a 64 MB memory card.

---

## 2. 2000s Photo Look & How the Effects Happen

Every hallmark of the early-2000s aesthetic emerged directly from physical optical constraints and first-generation digital signal processing. Below is the breakdown of **how early hardware caused each artifact** and **how 2000sCam's real-time GPU/ISP pipeline emulates it**.

### 2.1 Blown-Out Flash Highlights with Dark Moody Backgrounds
* **Hardware Cause:** The on-axis Xenon strobe fires an intense point-source burst directly at subjects 0.8 m–2.0 m away. Because irradiance drops with the square of distance ($1/d^2$), a background wall 5 m away receives **less than 10% of the foreground light**. Center-weighted metering exposes for the flash-lit face to prevent full-frame overexposure, plunging the ambient room 3–5 stops into shadowy darkness. Meanwhile, the narrow 8-stop CCD well saturates abruptly on foreheads, noses, lip gloss, and metallic jewelry, clipping RGB channels hard to `[255, 255, 255]` without modern multi-frame highlight recovery, while casting a tight razor-thin black shadow outline right behind subjects.
* **Software Emulation:**
  1. Construct a radial + luminance-weighted **Foreground Proximity Mask** centered on the active AF/subject zone.
  2. Apply **Ambient Falloff Suppression** outside the flash cone (`ambientGain = mix(1.0, 0.18, flashFalloff * (1.0 - coneMask))` with gamma darkening `pow(rgb, 1.35)`).
  3. Inject **Xenon Foreground Illumination** (`~6200K` cool-crisp bias) with a steep **Hard-Knee Shoulder Curve** that drives high-luminance skin/specular reflections past a configurable knee (`0.82–0.96`) into clean channel-coupled white blowout, plus optional **Retinal Red-Eye Retro-Reflection** tinting on dark pupil-like circular regions inside portraits.

### 2.2 Punchy / Quirky Color Cast
* **Hardware Cause:** Early CCDs utilized thick, richly pigmented Bayer Color Filter Arrays (CFAs) engineered to maximize color separation rather than colorimetric neutrality. Paired with primitive "Grey-World" Auto White Balance (AWB) algorithms and fixed `3×3` Color Correction Matrices (CCMs), digicams routinely misjudged mixed club neon, household tungsten bulbs, and fluorescent tubes—yielding electric cobalt skies, hyper-saturated reds/magentas, cool cyan-green shadow drifts (classic Canon IXUS / Fuji), or nostalgic amber-gold indoor warmth.
* **Software Emulation:**
  1. Transform linear RGB through **Profile-Specific `3×3` CCMs** paired with non-linear **YCbCr Chroma Curves** that boost midtone saturation while compressing highlight chroma.
  2. Apply **Perceptual Split-Toning** across shadow (`Y < 0.35`) and highlight (`Y > 0.68`) luminance bands (e.g., injecting `-Cr / +Cb` cyan into deep shadows or `+Cr / -Cb` tungsten amber across midtones) alongside configurable Kelvin/Tint AWB drift.

### 2.3 Chromatic Aberration & Haloing
* **Hardware Cause:** Compact `3x` zoom assemblies bent light aggressively through tiny, high-curvature molded glass/plastic elements without expensive fluorite or extra-low-dispersion (ED) doublets. Shorter blue/violet wavelengths refracted at steeper angles than red wavelengths (**Lateral Chromatic Aberration**), splitting high-contrast peripheral edges into red/cyan and blue/yellow fringes. Simultaneously, saturated CCD pixel wells spilled excess electrons into neighboring pixels (**CCD Blooming**) and scattered violet light inside microlens layers (**Purple Fringing / Highlight Haloing**).
* **Software Emulation:**
  1. **Radial Dispersion Sampling:** Offset UV coordinates radially from the optical center (`d = uv - 0.5`, `r2 = dot(d, d)`) per channel: sample Red at `uv + d * k_ca * r2`, Green at `uv`, and Blue at `uv - d * k_ca * r2`.
  2. **Specular Bloom & Purple Fringe Pass:** Extract pixels exceeding luminance threshold `T_halo`, blur with a multi-tap dual-radius kernel, tint outer fringes toward violet-magenta (`#B84DFF`) and warm halation, and screen-blend back over contrast boundaries—plus optional vertical 1D convolution streaks for **Interline CCD Vertical Smear**.

### 2.4 Soft Lenses
* **Hardware Cause:** Tiny wide-open `f/2.8` lenses suffered from spherical aberration, astigmatism, and field curvature, resolving acceptable sharpness in the central 40% of the frame while smearing fine textures toward the corners. Early ISPs attempted to compensate by applying a crude `3×3` hardware **Unsharp Mask**, producing distinctive bright/dark ringing halos around soft optical edges.
* **Software Emulation:**
  1. Downsample effective sampling grid to match target vintage sensor resolution (`0.3 MP VGA` to `7.1 MP`) prior to optical filtering.
  2. Apply a **Spatially Varying Radial Blur** (`radius = baseSoftness + cornerSmear * smoothstep(0.18, 0.85, r)`), followed by a luminance-only **Coarse `3×3` Digicam Peaking Filter** that recreates authentic early-digital crispy-yet-soft edge contours.

### 2.5 Digital Grain / Noise in Shadows
* **Hardware Cause:** Small photodiodes operating at `ISO 200–800` had poor signal-to-noise ratios in low light. Analog PGA amplification boosted read noise and thermal dark current before Bayer demosaicing. When bilinear demosaicing interpolated noisy R, G, and B neighbors, single-pixel errors smeared into **2–4 pixel magenta, green, and blue chroma blotches**, accompanied by gritty luminance pepper noise in underexposed shadows.
* **Software Emulation:**
  1. Compute a **Shadow Noise Envelope** `w_noise = pow(1.0 - clamp(luma, 0.0, 1.0), 2.2)` scaled by active `ISO` and emulated sensor pitch.
  2. Inject **Dual-Band Noise** in YCbCr space: high-frequency 1px monochromatic Gaussian/hash noise on `Y` (luma grit) + spatially quantized `3×3`-block low-frequency noise on `Cb` and `Cr` (authentic early-digital color speckle).

### 2.6 Slight Motion Blur
* **Hardware Cause:** Early compacts lacked optical image stabilization (OIS). In dim interiors or night streets, "Slow-Sync" or auto exposure selected shutter speeds between `1/6s` and `1/30s`. Pressing the stiff physical shutter button torqued the featherweight camera body, smearing ambient background lights into kinetic streaks while the `1/2000s` xenon strobe froze the foreground subject crisp inside the blur.
* **Software Emulation:**
  1. Maintain a **Temporal Ring Buffer / Ping-Pong Accumulation Texture** blending decayed historical frames (`mix(currentFrame, trailBuffer, motionBlurFactor)`) along slight camera/subject motion vectors.
  2. When Xenon Flash is active, composite a sharp instantaneous foreground flash exposure (`coneMask`) *atop* the temporally smeared ambient background trail—authentically reproducing 2004 club/party "shutter-drag" photography.

### 2.7 Optional Yellow / Orange Date Stamps
* **Hardware Cause:** Inherited from 1990s 35mm Quartz-Date film cameras (which exposed an internal amber LED behind the film emulsion), 2000s digicams burned a RTC timestamp (`'04 12 01` or `2004.12.01 23:42`) directly into the YCbCr pixel buffer using a fixed-ROM `7-segment` or `5×7 dot-matrix` font **before** hardware JPEG encoding—meaning JPEG `8×8` DCT mosquito artifacts and warm orange halation became permanently fused into the corner pixels.
* **Software Emulation:**
  1. Render custom vector/pixel **7-Segment Quartz LED** or **5×7 OSD Dot-Matrix** glyphs at the chosen corner (`12%` safe inset) with a three-layer optical glow: outer red-orange bloom (`#FF3B00`), saturated amber body (`#FF9E1B` or classic LCD `#FFE135`), and subtle incandescent core highlight.
  2. Composite the date stamp onto the photo buffer **prior** to final JPEG quantization (`canvas.toDataURL('image/jpeg', q)`) so genuine `8×8` DCT compression blocks wrap around the digits.

---

## 3. Apple Liquid Glass + Material You + Pro Camera UI

### 3.1 Apple Liquid Glass Optical Material System
**Liquid Glass** treats UI chrome not as flat opaque cards, but as physically simulated, optically refractive translucent volumes floating just millimeters above the live camera image:
* **Real-Time Refraction & Lensing:** Control capsules apply multi-pass optical backdrop filtering (`backdrop-filter: blur(22px) saturate(185%) contrast(108%)`) augmented by subtle SVG/shader edge displacement lensing so colors and light from the live viewfinder visibly bend and glow through buttons, dials, and sheets.
* **Dynamic Specular Rim Highlights:** Every glass pill features a directional 1px inner-bevel specular highlight (`linear-gradient(var(--glass-angle), rgba(255,255,255,0.58), rgba(255,255,255,0.04) 48%, rgba(255,255,255,0.26))`) whose angle shifts fluidly in real time with **device gyroscope tilt (`deviceorientation`) and finger touch coordinates**, mimicking curved optical glass catching studio light.
* **Fluid, Liquid-Like Motion:** Controls expand, coalesce, and collapse using critically damped **spring physics** (`stiffness: 380, damping: 28`). Tapping an exposure pill causes neighboring pills to part like mercury droplets while the active pill stretches seamlessly into a precision scrubbing track.

### 3.2 Material You (M3 Expressive) Dynamic Color & Shape System
While Liquid Glass governs *optical translucency, light reflection, and fluid motion*, **Material You** governs *chromatics, expressive geometry, tactile state hierarchy, and accessibility*:
* **Live Viewfinder & Wallpaper Dynamic Color Extraction:**
  * A lightweight background color-quantizer samples a `16×12` grid of the live viewfinder (or system theme seed) every `400 ms`, extracts the dominant high-chroma hue in perceptual HCT/HSL space, and smoothly interpolates (`lerp`) a full dark-camera tonal palette:
    * `--m3-primary` (Tone 80 vibrant accent for active dial needles, shutter focus lock, and slider thumbs)
    * `--m3-on-primary` (Tone 20 high-contrast glyph ink on active pills)
    * `--m3-primary-container` (Tone 30 translucent tint infused at `22%` opacity inside active Liquid Glass pills)
    * `--m3-secondary-container` & `--m3-outline-variant` (subtle structural separation)
  * Users can toggle between **Live Viewfinder Adaptive**, **2000s Cyber-Silver**, **Amber Quartz**, **Y2K Cobalt**, or **Emerald Matrix** Material You seeds.
* **Expressive Rounded Geometry & Clear Hierarchy:**
  * Inactive controls rest as stadium pills (`border-radius: 999px`); when toggled active, they morph smoothly into **expressive squircles (`border-radius: 14px`)** tinted with `--m3-primary-container`, providing unmistakable glanceable state feedback in dark shooting environments without cluttering the screen.
  * Typography pairs crisp geometric humanist labels (**Inter / System Sans**) for hierarchy with **tabular monospaced telemetry** (`JetBrains Mono / SF Mono`) so shutter speeds, ISO values, EV offsets, and histograms never jitter horizontally as numbers update.

### 3.3 Precision Pro-Camera Workflow Architecture
The fused **Liquid Glass + Material You** interface is organized into four non-intrusive spatial zones around an **unobstructed 4:3 native CCD viewfinder**:

```
┌──────────────────────────────────────────────────────────┐
│ [SD 128M • 048]  [⚡ PARTY]  [PEAK] [ZEBRA]  [📊 RGB HIST]│  ← Zone 1: Top Floating Liquid Glass Telemetry Bar
├──────────────────────────────────────────────────────────┤
│                                                          │
│       ┌────────┐      ┌────────┐      ┌────────┐         │
│       └────────┘      │  [AF]  │      └────────┘         │  ← Zone 2: Clean 4:3 Unobstructed Viewfinder
│                       └────────┘                         │     • 9-Zone / Tap-to-Focus Reticle + EV Sun Scrubber
│                                                          │     • Live Sobel Focus Peaking & Highlight Zebras
│                                                          │     • Optional 2000s Retro TFT OSD & Live Date Preview
│                                           '04 12 01      │
├──────────────────────────────────────────────────────────┤
│  [MODE: P]   [EV +0.3]   [ISO 400]   [1/30s]   [WB ⚡]   │  ← Zone 3: Pro Micro-Dial Strip (Expandable Tick Wheel)
│  ───────────┼───────┼───────▲───────┼───────┼─────────── │
├──────────────────────────────────────────────────────────┤
│   [🖼️ Gallery]     (  ● SHUTTER  )     [🎛️ Deep FX Lab]  │  ← Zone 4: Ergonomic Thumb Deck + W/T Zoom + Lens Cover
│                     [1x] [2x] [3x]                       │
└──────────────────────────────────────────────────────────┘
```

1. **Unobstructed Viewfinder:** Zero opaque black bars cover the 4:3 sensor frame. Half-pressing or holding the shutter fades auxiliary chrome down to `25%` opacity for pure framing focus.
2. **Live RGB + Luminance Histogram & Zebras:** A compact, tappable Liquid Glass histogram badge renders real-time 64-bin R, G, B, and Luminance curves at 30 fps alongside a highlight-clipping percentage indicator and toggleable **98% IRE Zebra stripes**—allowing photographers to dial in *intentional* 2000s xenon forehead blowout without accidentally clipping the entire frame.
3. **Focus Peaking & Multi-Zone AF:** Real-time GPU Sobel edge-gradient detection highlights razor-sharp focal planes in high-contrast emerald, cyan, amber, or dynamic Material You primary color, paired with classic 2000s 9-zone AF brackets and tap-to-focus lock (`AE/AF LOCK`).
4. **Precision Exposure / ISO / Shutter / WB Dials:** Tapping `EV`, `ISO`, `SHUTTER`, `WB`, or `MODE` smoothly morphs the Liquid Glass strip into a logarithmic tick-mark wheel with 1/3-stop detents and crisp 5 ms haptic clicks.

---

## 4. Deep Photo Customization Controls

Accessible via the **Deep FX Lab** Liquid Glass bottom sheet (which overlays only the lower deck so the upper viewfinder remains 100% visible for live previewing), every parameter is individually toggleable, fine-tunable, double-tap resettable, and saveable into custom camera presets.

### 4.1 Flash Power, Harshness & Red-Eye Engine
| Control | Type & Range | Hardware / Visual Effect |
| :--- | :--- | :--- |
| **Flash Mode** | Segmented Pill (`Off`, `Auto`, `Fill`, `Party Xenon`, `Slow-Sync`) | Selects strobe behavior; triggers real hardware Torch/screen xenon flash burst on capture. |
| **Flash Power** | Slider (`0%` – `100%`, default `75%`) | Controls foreground xenon exposure intensity and 6200K cool daylight punch. |
| **Background Falloff** | Slider (`0%` – `100%`, default `65%`) | Controls inverse-square ($1/d^2$) ambient background darkening for moody night-party contrast. |
| **Highlight Blowout / Harshness** | Slider (`0%` – `100%`, default `55%`) | Adjusts CCD highlight knee clipping hardness on skin oils, chrome, and bright fabrics. |
| **2000s Red-Eye Simulation** | Toggle (`Off` / `On`) | Simulates on-axis xenon retinal retro-reflection on detected/targeted portrait pupils + optional pre-flash blink. |

### 4.2 Sensor Size, Resolution & Grain Emulation
| Control | Type & Range | Hardware / Visual Effect |
| :--- | :--- | :--- |
| **Sensor Architecture** | Chip Selector (`1/2.7" 2.1MP CCD`, `1/2.5" 4.0MP CCD`, `1/1.8" 7.1MP Pro CCD`, `1/4" 0.3MP Flip-Phone CMOS`) | Sets native pixel sampling grid, dynamic range curve, and Bayer micro-contrast character. |
| **Shadow Luma Grain** | Slider (`0%` – `100%`, default `35%`) | Luminance-masked monochromatic shot/read grit concentrated in deep shadows and mid-lows. |
| **Chroma Blotch Noise** | Slider (`0%` – `100%`, default `30%`) | Low-frequency `Cb/Cr` magenta/green/blue demosaicing speckle authentic to ISO 400–800 digicams. |
| **CCD Vertical Smear** | Slider (`0%` – `100%`, default `20%`) | Simulates interline-transfer CCD vertical column overflow streaks from intense point light sources. |
| **Early JPEG Compression** | Slider (`30% Crunchy 2001` – `96% Fine`, default `78%`) | Controls real `8×8` DCT JPEG quantization quality and `4:2:0` mosquito artifacts on saved photos. |

### 4.3 2000s Color Profiles & White Balance Cast
* **Color Profile Selector (6 Signature Engines + Profile Strength `0%–100%`):**
  1. **Vivid Early Digital (Cyber-Shot):** Punchy cobalt blues, saturated carmine reds, crisp S-curve contrast, slight cool highlight sheen.
  2. **Cool Cyan Shadows (IXUS / ELPH):** Signature teal-cyan shadow drift (`+Cb` in lows) paired with clean, pearlescent skin highlights.
  3. **Warm Tungsten (House Party):** Nostalgic 2000s AWB under-correction indoors—golden-amber midtones and warm incandescent highlights.
  4. **Lo-Fi Y2K (Early CMOS):** Cross-processed green-yellow midtones, magenta shadow toe, crushed blacks, and narrowed dynamic range.
  5. **2000s Menu Sepia:** Authentic digicam firmware `YCbCr` sepia toning with warm cream highlights and deep umber shadows.
  6. **Digicam B&W:** High-contrast CCD monochrome with boosted red-channel skin luminance and gritty metallic midtones.

### 4.4 Optics: Lens Softness, Chromatic Aberration & Vignette
| Control | Type & Range | Hardware / Visual Effect |
| :--- | :--- | :--- |
| **Lens Softness** | Slider (`0%` – `100%`, default `25%`) | Controls spherical optical diffusion paired with subtle 2000s `3×3` digital unsharp ringing. |
| **Corner Field Smear** | Slider (`0%` – `100%`, default `35%`) | Radially increases astigmatic blur toward frame edges while keeping the center AF zone crisp. |
| **Chromatic Aberration** | Slider (`0%` – `100%`, default `40%`) | Radial Red/Cyan and Blue/Yellow lateral channel fringing toward frame corners. |
| **Purple Halo / Bloom** | Slider (`0%` – `100%`, default `35%`) | Longitudinal violet-magenta microlens haloing & warm CCD bloom around clipped highlights. |
| **Optical Vignette** | Slider (`0%` – `100%`, default `30%`) | Natural compact-zoom mechanical barrel shading (`cos^4` radial falloff) at `1x` wide-angle. |

### 4.5 Shutter Lag & Slow-Sync Motion Blur
| Control | Type & Range | Hardware / Visual Effect |
| :--- | :--- | :--- |
| **Shutter Lag & AF Hunt** | Slider (`0 ms Instant` – `450 ms Authentic 2003`, default `180 ms`) | Simulates contrast-AF focal racking + piezo double-beep lock delay before exposure capture. |
| **Motion Blur / Shutter Drag** | Slider (`0%` – `100%`, default `20%`) | Temporal light-trail persistence smearing ambient background lights behind flash-frozen subjects. |

### 4.6 Date / Time Stamp Studio
* **Enable Date Stamp:** Master Toggle (`On` / `Off`)
* **Typography Style:** `7-Segment Quartz LED` vs. `5×7 OSD Dot-Matrix`
* **Date Format:** `'04 12 01` (Classic YY MM DD) • `2004.12.01` • `12/01/2004 23:48` • `Live Current Date` vs. `Custom Vintage Year (2000–2009)`
* **LED Color & Halation:** `Classic Amber-Orange (#FF8C1A)` • `2002 Yellow LCD (#FFE033)` • `Ruby Quartz (#FF3B30)` • `Warm Cream (#FFF0C2)` + **Glow Intensity Slider (`0%–100%`)**
* **Corner Placement:** `Bottom-Right` (default) • `Bottom-Left` • `Top-Right` • `Top-Left`

### 4.7 Custom Camera Presets & Recipe Management
* **Built-In Factory Digicam Presets:**
  1. **Cyber-Shot P10 (2003):** `4.0MP CCD`, Vivid Early Digital, `65%` Xenon Flash, `35%` CA, Amber `'03` Stamp.
  2. **House Party Flash (2004):** `4.0MP CCD`, Warm Tungsten, `90%` Party Xenon + `80%` Dark Falloff + `45%` Slow-Sync Motion Trail + Red-Eye On.
  3. **IXUS Night Tokyo (2005):** `7.1MP CCD`, Cool Cyan Shadows, `ISO 800` Chroma Noise, `55%` Purple Halo, `40%` CCD Smear.
  4. **Flip-Phone VGA (2002):** `0.3MP CMOS`, Lo-Fi Y2K, `50%` Crunchy JPEG, Heavy Softness & Vignette, Dot-Matrix Stamp.
  5. **Pro Clean Glass (Modern Reference):** Zero retro degradation—pure optical pass-through with Pro Histogram, Peaking & Dials.
* **User Preset Studio:**
  * **Save Current Setup as Preset:** Custom name, icon/color badge, and full parameter snapshot persisted locally (`localStorage` + JSON export/import).
  * **One-Tap Preset Pill Switcher:** Accessible directly from the viewfinder bar for instantaneous mid-shoot camera swapping.
