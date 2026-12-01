#!/usr/bin/env python3
"""Generate crisp multi-density Android launcher icons for 2000sCam."""

import math
import os
import struct
import zlib


def write_png(path: str, width: int, height: int, rgba_bytes: bytes) -> None:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    raw = bytearray()
    stride = width * 4
    for y in range(height):
        raw.append(0)  # Filter type 0 (None)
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


def clamp(v: float, lo: float = 0.0, hi: float = 255.0) -> int:
    return int(max(lo, min(hi, round(v))))


def render_icon(size: int) -> bytes:
    buf = bytearray(size * size * 4)
    cx = (size - 1) * 0.5
    cy = (size - 1) * 0.52
    half = size * 0.44
    corner_r = size * 0.22

    for y in range(size):
        ny = y / (size - 1)
        for x in range(size):
            nx = x / (size - 1)
            idx = (y * size + x) * 4

            # Signed distance to rounded squircle body
            dx = abs(x - (size - 1) * 0.5) - (half - corner_r)
            dy = abs(y - (size - 1) * 0.5) - (half - corner_r)
            outside = math.hypot(max(dx, 0.0), max(dy, 0.0)) + min(max(dx, dy), 0.0) - corner_r

            if outside > 0.8:
                buf[idx : idx + 4] = b"\x00\x00\x00\x00"
                continue

            aa = max(0.0, min(1.0, 0.8 - outside))

            # Brushed anodized silver/titanium digicam shell
            hairline = math.sin(y * 2.7) * 5.5 + math.sin(y * 7.1 + x * 0.2) * 2.5
            sheen = (1.0 - abs(nx * 0.85 + ny * 0.55 - 0.68)) * 48.0
            r = 178 + sheen + hairline
            g = 186 + sheen + hairline
            b = 200 + sheen * 1.08 + hairline

            # Subtle Liquid Glass iridescent top bevel
            if ny < 0.16:
                rim = (0.16 - ny) / 0.16
                r += rim * 45
                g += rim * 50
                b += rim * 60

            # Xenon strobe window (top-right of camera faceplate)
            fx_x = size * 0.73
            fx_y = size * 0.24
            if abs(x - fx_x) < size * 0.10 and abs(y - fx_y) < size * 0.048:
                glow = 1.0 - (abs(x - fx_x) / (size * 0.10)) * 0.4
                r = 225 * glow + 30
                g = 244 * glow + 20
                b = 255

            # Orange AF LED dot
            led_d = math.hypot(x - size * 0.26, y - size * 0.24)
            if led_d < size * 0.032:
                r, g, b = 255, 138, 36

            # Center Multi-Coated CCD Lens Barrel
            ld = math.hypot(x - cx, y - cy)
            outer_ring = size * 0.30
            inner_ring = size * 0.235
            glass_r = size * 0.195

            if ld < outer_ring:
                if ld >= inner_ring:
                    # Conic machined chrome bevel
                    ang = math.atan2(y - cy, x - cx)
                    chrome = 195 + 54 * math.sin(ang * 3.0 + 0.8)
                    r, g, b = chrome, chrome + 3, chrome + 10
                elif ld >= glass_r:
                    # Dark anodized lens baffle ring
                    r, g, b = 26, 30, 40
                else:
                    # Deep sapphire-violet coated glass objective + Liquid Glass specular arc
                    t = ld / glass_r
                    r = 18 + 38 * (1.0 - t)
                    g = 34 + 92 * (1.0 - t * 0.7)
                    b = 82 + 150 * (1.0 - t * 0.5)

                    # Specular highlight droplet (top-left of glass)
                    spec_d = math.hypot(x - (cx - glass_r * 0.34), y - (cy - glass_r * 0.34))
                    if spec_d < glass_r * 0.32:
                        sp = (1.0 - spec_d / (glass_r * 0.32)) ** 1.7
                        r += sp * 220
                        g += sp * 225
                        b += sp * 235

                    # Secondary magenta-cyan coating glint (bottom-right)
                    glint_d = math.hypot(x - (cx + glass_r * 0.36), y - (cy + glass_r * 0.36))
                    if glint_d < glass_r * 0.26:
                        gl = (1.0 - glint_d / (glass_r * 0.26)) ** 1.5
                        r += gl * 120
                        g += gl * 40
                        b += gl * 145

            buf[idx] = clamp(r)
            buf[idx + 1] = clamp(g)
            buf[idx + 2] = clamp(b)
            buf[idx + 3] = clamp(aa * 255.0)

    return bytes(buf)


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
        write_png(out_path, px, px, render_icon(px))
        print(f"Generated {out_path} ({px}x{px})")


if __name__ == "__main__":
    main()
