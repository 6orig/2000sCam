#!/usr/bin/env python3
"""
Generates HLcam Material You Adaptive Launcher Icons:
- Legacy & round mipmaps (mdpi..xxxhdpi)
- Adaptive foreground, background, and Android 13+ Material You monochrome layers
- Web PWA icon (web/icons/hlcam-192.png)
Uses pure Python 2x2 super-sampled signed-distance fields (zero external dependencies).
"""

import math
import os
import struct
import zlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def write_png(path: str, width: int, height: int, rgba_bytes: bytes) -> None:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    raw = bytearray()
    stride = width * 4
    for y in range(height):
        raw.append(0)
        raw.extend(rgba_bytes[y * stride : (y + 1) * stride])

    def chunk(tag: bytes, data: bytes) -> bytes:
        return (
            struct.pack(">I", len(data))
            + tag
            + data
            + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)
        )

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(bytes(raw), 9)) + chunk(b"IEND", b"")
    with open(path, "wb") as f:
        f.write(png)


def clamp01(v: float) -> float:
    return 0.0 if v < 0.0 else (1.0 if v > 1.0 else v)


def smoothstep(e0: float, e1: float, x: float) -> float:
    t = clamp01((x - e0) / (e1 - e0))
    return t * t * (3.0 - 2.0 * t)


def sd_rounded_box(px: float, py: float, bx: float, by: float, r: float) -> float:
    qx = abs(px) - bx + r
    qy = abs(py) - by + r
    out = math.hypot(max(qx, 0.0), max(qy, 0.0))
    inside = min(max(qx, qy), 0.0)
    return out + inside - r


def sd_segment(px: float, py: float, ax: float, ay: float, bx: float, by: float) -> float:
    pax, pay = px - ax, py - ay
    bax, bay = bx - ax, by - ay
    h = clamp01((pax * bax + pay * bay) / (bax * bax + bay * bay + 1e-9))
    return math.hypot(pax - bax * h, pay - bay * h)


def blend(dst: tuple, src: tuple) -> tuple:
    dr, dg, db, da = dst
    sr, sg, sb, sa = src
    out_a = sa + da * (1.0 - sa)
    if out_a <= 1e-6:
        return (0.0, 0.0, 0.0, 0.0)
    r = (sr * sa + dr * da * (1.0 - sa)) / out_a
    g = (sg * sa + dg * da * (1.0 - sa)) / out_a
    b = (sb * sa + db * da * (1.0 - sa)) / out_a
    return (r, g, b, out_a)


def sample_emblem(nx: float, ny: float, aa: float, monochrome: bool = False) -> tuple:
    """
    nx, ny in [-1, 1]. Draws the HLcam Horizon-Lock Camera Emblem:
    - Outer 360 degree gimbal ring with cardinal ticks
    - Precision camera lens ring
    - Glowing dead-level horizontal horizon lock bar & center reticle
    """
    col = (0.0, 0.0, 0.0, 0.0)
    dist = math.hypot(nx, ny)

    # 1. Outer 360 gimbal ring (broken near horizon bar for dynamic look)
    ring_d = abs(dist - 0.50) - 0.042
    gap_mask = smoothstep(0.07, 0.13, abs(ny))
    ring_a = (1.0 - smoothstep(-aa, aa, ring_d)) * (0.35 + 0.65 * gap_mask)
    if ring_a > 0:
        c = (1.0, 1.0, 1.0, ring_a) if monochrome else (0.82, 0.90, 1.0, ring_a * 0.92)
        col = blend(col, c)

    # 2. Inner optical lens housing
    lens_outer_a = 1.0 - smoothstep(-aa, aa, dist - 0.33)
    if lens_outer_a > 0 and not monochrome:
        col = blend(col, (0.07, 0.12, 0.20, lens_outer_a * 0.92))

    lens_ring_d = abs(dist - 0.31) - 0.036
    lens_ring_a = 1.0 - smoothstep(-aa, aa, lens_ring_d)
    if lens_ring_a > 0:
        c = (1.0, 1.0, 1.0, lens_ring_a) if monochrome else (0.66, 0.82, 1.0, lens_ring_a)
        col = blend(col, c)

    # 3. Dead-level Horizon Lock Beam (signature emerald/cyan M3 accent)
    bar_d = sd_segment(nx, ny, -0.60, 0.0, 0.60, 0.0) - 0.036
    # Leave clean center aperture gap around reticle
    center_gap = smoothstep(0.11, 0.16, abs(nx))
    bar_a = (1.0 - smoothstep(-aa, aa, bar_d)) * center_gap
    if bar_a > 0:
        c = (1.0, 1.0, 1.0, bar_a) if monochrome else (0.38, 0.95, 0.76, bar_a)
        col = blend(col, c)

    # 4. Center precision lock dot
    dot_a = 1.0 - smoothstep(-aa, aa, dist - 0.068)
    if dot_a > 0:
        c = (1.0, 1.0, 1.0, dot_a) if monochrome else (0.50, 0.98, 0.82, dot_a)
        col = blend(col, c)

    # 5. Top degree indicator tick (0.0 deg lock mark)
    tick_d = sd_segment(nx, ny, 0.0, -0.58, 0.0, -0.44) - 0.028
    tick_a = 1.0 - smoothstep(-aa, aa, tick_d)
    if tick_a > 0:
        c = (1.0, 1.0, 1.0, tick_a) if monochrome else (0.50, 0.98, 0.82, tick_a)
        col = blend(col, c)

    return col


def render_icon(size: int, mode: str) -> bytes:
    """
    mode:
      'legacy_squircle' | 'legacy_round' | 'adaptive_bg' | 'adaptive_fg' | 'adaptive_mono'
    """
    buf = bytearray(size * size * 4)
    aa = 2.2 / size
    offsets = (-0.25, 0.25)

    for y in range(size):
        for x in range(size):
            ar = ag = ab = aa_acc = 0.0
            for oy in offsets:
                ny = ((y + 0.5 + oy) / size) * 2.0 - 1.0
                for ox in offsets:
                    nx = ((x + 0.5 + ox) / size) * 2.0 - 1.0
                    col = (0.0, 0.0, 0.0, 0.0)

                    if mode in ("legacy_squircle", "legacy_round", "adaptive_bg"):
                        if mode == "legacy_squircle":
                            mask_d = sd_rounded_box(nx, ny, 0.88, 0.88, 0.40)
                            bg_a = 1.0 - smoothstep(-aa, aa, mask_d)
                        elif mode == "legacy_round":
                            mask_d = math.hypot(nx, ny) - 0.92
                            bg_a = 1.0 - smoothstep(-aa, aa, mask_d)
                        else:
                            bg_a = 1.0

                        if bg_a > 0:
                            # Material You deep tonal obsidian-sapphire gradient
                            t = clamp01((nx * 0.45 + ny * 0.75 + 1.0) * 0.5)
                            glow = math.exp(-((nx + 0.25) ** 2 + (ny + 0.30) ** 2) * 1.6)
                            r = 0.06 + 0.06 * (1.0 - t) + 0.08 * glow
                            g = 0.10 + 0.12 * (1.0 - t) + 0.18 * glow
                            b = 0.18 + 0.20 * (1.0 - t) + 0.26 * glow
                            col = (clamp01(r), clamp01(g), clamp01(b), bg_a)

                    if mode in ("legacy_squircle", "legacy_round"):
                        # Scale emblem nicely inside legacy icon
                        emb = sample_emblem(nx / 0.82, ny / 0.82, aa / 0.82, monochrome=False)
                        # Clip to background alpha
                        emb = (emb[0], emb[1], emb[2], emb[3] * col[3])
                        col = blend(col, emb)
                    elif mode == "adaptive_fg":
                        # Android adaptive icon safe zone is inner 66/108 (~0.61 radius)
                        col = sample_emblem(nx / 0.62, ny / 0.62, aa / 0.62, monochrome=False)
                    elif mode == "adaptive_mono":
                        col = sample_emblem(nx / 0.62, ny / 0.62, aa / 0.62, monochrome=True)

                    ar += col[0] * col[3]
                    ag += col[1] * col[3]
                    ab += col[2] * col[3]
                    aa_acc += col[3]

            a_final = aa_acc * 0.25
            if a_final > 1e-5:
                r_final = clamp01((ar * 0.25) / a_final)
                g_final = clamp01((ag * 0.25) / a_final)
                b_final = clamp01((ab * 0.25) / a_final)
            else:
                r_final = g_final = b_final = a_final = 0.0

            idx = (y * size + x) * 4
            buf[idx] = int(round(r_final * 255))
            buf[idx + 1] = int(round(g_final * 255))
            buf[idx + 2] = int(round(b_final * 255))
            buf[idx + 3] = int(round(a_final * 255))
    return bytes(buf)


def main() -> None:
    res_dir = os.path.join(ROOT, "android", "res")
    densities = {
        "mipmap-mdpi": (48, 108),
        "mipmap-hdpi": (72, 162),
        "mipmap-xhdpi": (96, 216),
        "mipmap-xxhdpi": (144, 324),
        "mipmap-xxxhdpi": (192, 432),
    }

    for folder, (legacy_px, adaptive_px) in densities.items():
        dpath = os.path.join(res_dir, folder)
        write_png(os.path.join(dpath, "ic_launcher.png"), legacy_px, legacy_px, render_icon(legacy_px, "legacy_squircle"))
        write_png(os.path.join(dpath, "ic_launcher_round.png"), legacy_px, legacy_px, render_icon(legacy_px, "legacy_round"))
        write_png(os.path.join(dpath, "ic_launcher_background.png"), adaptive_px, adaptive_px, render_icon(adaptive_px, "adaptive_bg"))
        write_png(os.path.join(dpath, "ic_launcher_foreground.png"), adaptive_px, adaptive_px, render_icon(adaptive_px, "adaptive_fg"))
        write_png(os.path.join(dpath, "ic_launcher_monochrome.png"), adaptive_px, adaptive_px, render_icon(adaptive_px, "adaptive_mono"))

    write_png(os.path.join(ROOT, "web", "icons", "hlcam-192.png"), 192, 192, render_icon(192, "legacy_squircle"))
    print("Generated Material You adaptive + monochrome + legacy icons for HLcam.")


if __name__ == "__main__":
    main()
