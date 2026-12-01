#!/usr/bin/env python3
"""
Generate crisp 4x-supersampled Material You (M3 Expressive) launcher icons
plus Android Adaptive + Material You Monochrome vector drawables for 2000sCam.
"""

import math
import os
import struct
import zlib


def write_png(path: str, width: int, height: int, rgba_bytes: bytes) -> None:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    raw = bytearray()
    stride = width * 4
    for y in range(height):
        raw.append(0)
        raw.extend(rgba_bytes[y * stride : (y + 1) * stride])

    def chunk(tag: bytes, data: bytes) -> bytes:
        crc = zlib.crc32(tag + data) & 0xFFFFFFFF
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", crc)

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    png = (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", ihdr)
        + chunk(b"IDAT", zlib.compress(bytes(raw), 9))
        + chunk(b"IEND", b"")
    )
    with open(path, "wb") as f:
        f.write(png)


def sd_rounded_box(px: float, py: float, bx: float, by: float, r: float) -> float:
    qx = abs(px) - bx + r
    qy = abs(py) - by + r
    return math.hypot(max(qx, 0.0), max(qy, 0.0)) + min(max(qx, qy), 0.0) - r


def sample_m3_icon(nx: float, ny: float) -> tuple[float, float, float, float]:
    """Sample normalized [-1, 1] coordinate in Material You Expressive design space."""
    # Outer Material 3 Squircle container
    d_outer = sd_rounded_box(nx, ny, 0.88, 0.88, 0.42)
    if d_outer > 0.0:
        return (0.0, 0.0, 0.0, 0.0)

    # M3 Tonal Container Background (#1B2234 -> #232D45 subtle diagonal tonal surface)
    t_bg = (nx + ny + 2.0) * 0.25
    r = 24.0 + t_bg * 16.0
    g = 31.0 + t_bg * 20.0
    b = 48.0 + t_bg * 28.0

    # Expressive M3 Camera Body Pill (Primary Container #A8C7FA / #D3E3FD tonal accent)
    # Top shutter bump on left-top of camera silhouette
    d_bump = sd_rounded_box(nx + 0.26, ny + 0.43, 0.14, 0.08, 0.05)
    d_cam = min(sd_rounded_box(nx, ny - 0.03, 0.56, 0.41, 0.20), d_bump)

    if d_cam <= 0.0:
        # Clean flat Material You Primary Container (#C2DCFF)
        r, g, b = 204.0, 226.0, 255.0

        # 2000s Retro Flash Pill Cutout (Top-Right of Camera Body — M3 Tertiary Amber #FFB784)
        d_flash = sd_rounded_box(nx - 0.31, ny + 0.21, 0.12, 0.065, 0.045)
        if d_flash <= 0.0:
            r, g, b = 255.0, 173.0, 96.0

        # Tiny REC / Tally Dot (Top-Left of Camera Body — M3 Error/Coral #FF5449)
        if math.hypot(nx + 0.34, ny + 0.21) <= 0.052:
            r, g, b = 255.0, 92.0, 82.0

        # Central Optical Lens Ring (Dark OnPrimaryContainer #0B1B36)
        ld = math.hypot(nx, ny - 0.05)
        if ld <= 0.31:
            r, g, b = 16.0, 29.0, 52.0
            # Inner M3 Primary Iris Ring (#5695F6)
            if ld <= 0.22:
                r, g, b = 78.0, 148.0, 248.0
            # Deep Core Aperture (#0B1528)
            if ld <= 0.115:
                r, g, b = 12.0, 22.0, 40.0
            # Clean Geometric M3 Accent Dot inside Lens
            if math.hypot(nx + 0.075, ny - 0.05 + 0.075) <= 0.042:
                r, g, b = 228.0, 240.0, 255.0

    return (r, g, b, 255.0)


def render_icon_ssaa(size: int, samples: int = 4) -> bytes:
    buf = bytearray(size * size * 4)
    inv_s = 1.0 / samples
    total = samples * samples
    for y in range(size):
        for x in range(size):
            sr = sg = sb = sa = 0.0
            for sy in range(samples):
                ny = ((y + (sy + 0.5) * inv_s) / size) * 2.0 - 1.0
                for sx in range(samples):
                    nx = ((x + (sx + 0.5) * inv_s) / size) * 2.0 - 1.0
                    cr, cg, cb, ca = sample_m3_icon(nx, ny)
                    sr += cr * (ca / 255.0)
                    sg += cg * (ca / 255.0)
                    sb += cb * (ca / 255.0)
                    sa += ca
            idx = (y * size + x) * 4
            if sa > 0.0:
                alpha = sa / total
                scale = 255.0 / sa
                buf[idx] = min(255, max(0, round(sr * scale)))
                buf[idx + 1] = min(255, max(0, round(sg * scale)))
                buf[idx + 2] = min(255, max(0, round(sb * scale)))
                buf[idx + 3] = min(255, max(0, round(alpha)))
    return bytes(buf)


def write_adaptive_xmls(res_dir: str) -> None:
    os.makedirs(os.path.join(res_dir, "drawable"), exist_ok=True)
    os.makedirs(os.path.join(res_dir, "mipmap-anydpi-v26"), exist_ok=True)

    bg_xml = """<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path
        android:fillColor="#1A2235"
        android:pathData="M0,0h108v108h-108z" />
</vector>
"""

    fg_xml = """<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <!-- Top Shutter Tab -->
    <path
        android:fillColor="#CCE2FF"
        android:pathData="M36,33h12c2.2,0 4,1.8 4,4v4H32v-4c0,-2.2 1.8,-4 4,-4z" />
    <!-- Expressive M3 Camera Body -->
    <path
        android:fillColor="#CCE2FF"
        android:pathData="M34,38h40c6.6,0 12,5.4 12,12v20c0,6.6 -5.4,12 -12,12H34c-6.6,0 -12,-5.4 -12,-12V50c0,-6.6 5.4,-12 12,-12z" />
    <!-- 2000s Amber Flash Window -->
    <path
        android:fillColor="#FFAD60"
        android:pathData="M67,44h9c1.7,0 3,1.3 3,3s-1.3,3 -3,3h-9c-1.7,0 -3,-1.3 -3,-3s1.3,-3 3,-3z" />
    <!-- Tally Dot -->
    <path
        android:fillColor="#FF5C52"
        android:pathData="M34,47m-3,0a3,3 0,1 1,6 0a3,3 0,1 1,-6 0" />
    <!-- Outer Lens Barrel -->
    <path
        android:fillColor="#101D34"
        android:pathData="M54,60m-15,0a15,15 0,1 1,30 0a15,15 0,1 1,-30 0" />
    <!-- M3 Primary Lens Iris -->
    <path
        android:fillColor="#4E94F8"
        android:pathData="M54,60m-10.5,0a10.5,10.5 0,1 1,21 0a10.5,10.5 0,1 1,-21 0" />
    <!-- Inner Pupil -->
    <path
        android:fillColor="#0C1628"
        android:pathData="M54,60m-5.5,0a5.5,5.5 0,1 1,11 0a5.5,5.5 0,1 1,-11 0" />
    <!-- Crisp Geometric Catchlight -->
    <path
        android:fillColor="#E4F0FF"
        android:pathData="M50.5,56.5m-2.2,0a2.2,2.2 0,1 1,4.4 0a2.2,2.2 0,1 1,-4.4 0" />
</vector>
"""

    mono_xml = """<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path
        android:fillColor="#FFFFFF"
        android:fillType="evenOdd"
        android:pathData="M36,33h12c2.2,0 4,1.8 4,4v1h22c6.6,0 12,5.4 12,12v20c0,6.6 -5.4,12 -12,12H34c-6.6,0 -12,-5.4 -12,-12V50c0,-6.6 5.4,-12 12,-12v-1c0,-2.2 1.8,-4 4,-4zM54,46a14,14 0,1 0,0 28a14,14 0,1 0,0 -28zM54,52a8,8 0,1 1,0 16a8,8 0,1 1,0 -16zM68,44h8a2.5,2.5 0,0 1,0 5h-8a2.5,2.5 0,0 1,0 -5z" />
</vector>
"""

    adaptive_xml = """<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/ic_launcher_background" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
    <monochrome android:drawable="@drawable/ic_launcher_monochrome" />
</adaptive-icon>
"""

    with open(os.path.join(res_dir, "drawable/ic_launcher_background.xml"), "w") as f:
        f.write(bg_xml)
    with open(os.path.join(res_dir, "drawable/ic_launcher_foreground.xml"), "w") as f:
        f.write(fg_xml)
    with open(os.path.join(res_dir, "drawable/ic_launcher_monochrome.xml"), "w") as f:
        f.write(mono_xml)
    with open(os.path.join(res_dir, "mipmap-anydpi-v26/ic_launcher.xml"), "w") as f:
        f.write(adaptive_xml)


def main() -> None:
    densities = {
        "mipmap-mdpi": 48,
        "mipmap-hdpi": 72,
        "mipmap-xhdpi": 96,
        "mipmap-xxhdpi": 144,
        "mipmap-xxxhdpi": 192,
    }
    base = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "android", "res")
    for folder, px in densities.items():
        out_path = os.path.join(base, folder, "ic_launcher.png")
        write_png(out_path, px, px, render_icon_ssaa(px, samples=4))
        print(f"Generated M3 icon {out_path} ({px}x{px})")
    write_adaptive_xmls(base)
    print("Generated Android Adaptive + Material You Monochrome vector icons")


if __name__ == "__main__":
    main()
