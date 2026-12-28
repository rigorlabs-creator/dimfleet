#!/usr/bin/env python3
"""Deterministic zero-dependency 1200x630 PNG generator for public/og-dimfleet.png.

Renders DimFleet's Precision Packaging Engineering OpenGraph card with zero
third-party logos or external fonts (DF-C1 compliant).
"""
import math
import os
import struct
import zlib

W, H = 1200, 630
buf = bytearray(W * H * 3)


def set_px(x, y, r, g, b, a=1.0):
    if 0 <= x < W and 0 <= y < H:
        idx = (y * W + x) * 3
        if a >= 0.999:
            buf[idx] = r
            buf[idx + 1] = g
            buf[idx + 2] = b
        elif a > 0:
            inv = 1.0 - a
            buf[idx] = int(buf[idx] * inv + r * a)
            buf[idx + 1] = int(buf[idx + 1] * inv + g * a)
            buf[idx + 2] = int(buf[idx + 2] * inv + b * a)


def hex_rgb(h):
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


def fill_rect(x0, y0, w, h, col, a=1.0):
    r, g, b = col
    x1 = max(0, int(x0))
    y1 = max(0, int(y0))
    x2 = min(W, int(x0 + w))
    y2 = min(H, int(y0 + h))
    if a >= 0.999:
        row = bytes([r, g, b]) * (x2 - x1)
        for y in range(y1, y2):
            off = (y * W + x1) * 3
            buf[off : off + len(row)] = row
    else:
        for y in range(y1, y2):
            for x in range(x1, x2):
                set_px(x, y, r, g, b, a)


def stroke_rect(x0, y0, w, h, col, t=1):
    fill_rect(x0, y0, w, t, col)
    fill_rect(x0, y0 + h - t, w, t, col)
    fill_rect(x0, y0, t, h, col)
    fill_rect(x0 + w - t, y0, t, h, col)


def fill_poly(pts, col, a=1.0):
    r, g, b = col
    ys = [p[1] for p in pts]
    ymin = max(0, int(math.floor(min(ys))))
    ymax = min(H - 1, int(math.ceil(max(ys))))
    n = len(pts)
    for y in range(ymin, ymax + 1):
        xs = []
        for i in range(n):
            x1, y1 = pts[i]
            x2, y2 = pts[(i + 1) % n]
            if (y1 <= y < y2) or (y2 <= y < y1):
                xs.append(x1 + (y - y1) * (x2 - x1) / (y2 - y1))
        xs.sort()
        for k in range(0, len(xs) - 1, 2):
            xa = max(0, int(math.ceil(xs[k])))
            xb = min(W - 1, int(math.floor(xs[k + 1])))
            for x in range(xa, xb + 1):
                set_px(x, y, r, g, b, a)


def draw_line(x0, y0, x1, y1, col, thickness=2):
    r, g, b = col
    dx = x1 - x0
    dy = y1 - y0
    steps = max(int(math.hypot(dx, dy) * 2), 1)
    rad = thickness / 2.0
    for i in range(steps + 1):
        t = i / steps
        cx = x0 + dx * t
        cy = y0 + dy * t
        ix0 = int(math.floor(cx - rad))
        ix1 = int(math.ceil(cx + rad))
        iy0 = int(math.floor(cy - rad))
        iy1 = int(math.ceil(cy + rad))
        for py in range(iy0, iy1 + 1):
            for px in range(ix0, ix1 + 1):
                d = math.hypot(px - cx, py - cy)
                if d <= rad:
                    set_px(px, py, r, g, b, 1.0)
                elif d <= rad + 0.8:
                    set_px(px, py, r, g, b, max(0.0, 1.0 - (d - rad) / 0.8))


def stroke_poly(pts, col, t=2):
    for i in range(len(pts)):
        x0, y0 = pts[i]
        x1, y1 = pts[(i + 1) % len(pts)]
        draw_line(x0, y0, x1, y1, col, t)


FONT = {
    "A": ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
    "B": ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
    "C": ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
    "D": ["11100", "10010", "10001", "10001", "10001", "10010", "11100"],
    "E": ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
    "F": ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
    "G": ["01110", "10001", "10000", "10111", "10001", "10001", "01110"],
    "H": ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
    "I": ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
    "J": ["00111", "00010", "00010", "00010", "10010", "10010", "01100"],
    "K": ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
    "L": ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
    "M": ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
    "N": ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
    "O": ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
    "P": ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
    "Q": ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
    "R": ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
    "S": ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
    "T": ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
    "U": ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
    "V": ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
    "W": ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
    "X": ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
    "Y": ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
    "Z": ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
    "0": ["01110", "10011", "10101", "10101", "11001", "10001", "01110"],
    "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
    "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
    "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
    "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
    "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
    "6": ["01110", "10000", "11110", "10001", "10001", "10001", "01110"],
    "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
    "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
    "9": ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
    "a": ["00000", "00000", "01110", "00001", "01111", "10001", "01111"],
    "b": ["10000", "10000", "11110", "10001", "10001", "10001", "11110"],
    "c": ["00000", "00000", "01110", "10000", "10000", "10001", "01110"],
    "d": ["00001", "00001", "01111", "10001", "10001", "10001", "01111"],
    "e": ["00000", "00000", "01110", "10001", "11111", "10000", "01110"],
    "f": ["00110", "01000", "11100", "01000", "01000", "01000", "01000"],
    "g": ["00000", "00000", "01111", "10001", "01111", "00001", "01110"],
    "h": ["10000", "10000", "11110", "10001", "10001", "10001", "10001"],
    "i": ["00100", "00000", "01100", "00100", "00100", "00100", "01110"],
    "j": ["00010", "00000", "00110", "00010", "00010", "10010", "01100"],
    "k": ["10000", "10000", "10010", "10100", "11000", "10100", "10010"],
    "l": ["01100", "00100", "00100", "00100", "00100", "00100", "01110"],
    "m": ["00000", "00000", "11010", "10101", "10101", "10101", "10001"],
    "n": ["00000", "00000", "11110", "10001", "10001", "10001", "10001"],
    "o": ["00000", "00000", "01110", "10001", "10001", "10001", "01110"],
    "p": ["00000", "00000", "11110", "10001", "11110", "10000", "10000"],
    "q": ["00000", "00000", "01111", "10001", "01111", "00001", "00001"],
    "r": ["00000", "00000", "10110", "11001", "10000", "10000", "10000"],
    "s": ["00000", "00000", "01111", "10000", "01110", "00001", "11110"],
    "t": ["01000", "01000", "11100", "01000", "01000", "01001", "00110"],
    "u": ["00000", "00000", "10001", "10001", "10001", "10011", "01101"],
    "v": ["00000", "00000", "10001", "10001", "10001", "01010", "00100"],
    "w": ["00000", "00000", "10001", "10001", "10101", "10101", "01010"],
    "x": ["00000", "00000", "10001", "01010", "00100", "01010", "10001"],
    "y": ["00000", "00000", "10001", "10001", "01111", "00001", "01110"],
    "z": ["00000", "00000", "11111", "00010", "00100", "01000", "11111"],
    ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
    ",": ["00000", "00000", "00000", "00000", "00000", "00100", "01000"],
    "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
    "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
    ":": ["00000", "00100", "00100", "00000", "00100", "00100", "00000"],
    "$": ["00100", "01111", "10100", "01110", "00101", "11110", "00100"],
    '"': ["01010", "01010", "00000", "00000", "00000", "00000", "00000"],
    "&": ["01100", "10010", "10100", "01000", "10101", "10010", "01101"],
    "+": ["00000", "00100", "00100", "11111", "00100", "00100", "00000"],
    "%": ["11001", "11010", "00010", "00100", "01000", "01011", "10011"],
    "*": ["00000", "00000", "00100", "01110", "00100", "00000", "00000"],
    " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
}


def draw_text(x, y, text, scale, col, bold=False):
    cx = x
    for ch in text:
        g = FONT.get(ch, FONT[" "])
        for row_i, row in enumerate(g):
            for col_i, bit in enumerate(row):
                if bit == "1":
                    fill_rect(
                        cx + col_i * scale,
                        y + row_i * scale,
                        scale + (1 if bold else 0),
                        scale,
                        col,
                    )
        cx += 6 * scale


def main():
    bg = hex_rgb("#F7F5F0")
    grid = hex_rgb("#E6E2D8")
    border = hex_rgb("#DDD8CE")
    kraft = hex_rgb("#B87A40")
    kraft_50 = hex_rgb("#FBF5EE")
    kraft_200 = hex_rgb("#E7CFAF")
    kraft_700 = hex_rgb("#7C4A1D")
    ink = hex_rgb("#0F172A")
    slate = hex_rgb("#334155")
    muted = hex_rgb("#475569")
    white = (255, 255, 255)
    cobalt = hex_rgb("#1D4ED8")
    blue_t = hex_rgb("#DBEAFE")
    blue_l = hex_rgb("#93C5FD")
    blue_r = hex_rgb("#3B82F6")
    crimson = hex_rgb("#991B1B")
    crimson_bg = hex_rgb("#FEF2F2")
    crimson_bd = hex_rgb("#FECACA")
    emerald = hex_rgb("#065F46")
    emerald_bg = hex_rgb("#ECFDF5")
    emerald_bd = hex_rgb("#A7F3D0")
    amber = hex_rgb("#D97706")
    amber_txt = hex_rgb("#92400E")
    recessed = hex_rgb("#F1EFEA")

    fill_rect(0, 0, W, H, bg)
    for gx in range(0, W, 30):
        fill_rect(gx, 0, 1, H, grid)
    for gy in range(0, H, 30):
        fill_rect(0, gy, W, 1, grid)
    fill_rect(0, 0, W, 8, kraft)

    fill_rect(64, 56, 48, 48, ink)
    stroke_poly(
        [(88, 65), (102, 73), (102, 87), (88, 95), (74, 87), (74, 73)],
        hex_rgb("#E2A96F"),
        2.2,
    )
    draw_line(74, 73, 88, 81, white, 2)
    draw_line(102, 73, 88, 81, white, 2)
    draw_line(88, 81, 88, 95, white, 2)

    draw_text(128, 66, "DimFleet", 4, ink, bold=True)
    fill_rect(340, 64, 172, 30, kraft_50)
    stroke_rect(340, 64, 172, 30, kraft_200, 1)
    draw_text(354, 72, "BY RIGORLABS", 2, kraft_700, bold=True)

    draw_text(64, 152, "Stop Paying to", 6, ink, bold=True)
    draw_text(64, 208, "Ship Air.", 6, ink, bold=True)
    draw_text(64, 276, "Box-Fleet, DIM Weight &", 4, slate, bold=True)
    draw_text(64, 314, "Size-Tier Cliff Optimizer", 4, slate, bold=True)

    draw_text(64, 368, 'Detect 0.25"-1.0" packaging cliffs, solve', 2, muted)
    draw_text(64, 394, "your optimal 3-5 box fleet, and export", 2, muted)
    draw_text(64, 420, "Shopify DIM-adjusted weight CSVs locally.", 2, muted)

    pills = [
        (64, 470, 224, "6-Axis 3D Box Fit", ink),
        (298, 470, 226, '0.25" Cliff Radar', crimson),
        (534, 470, 192, "3-5 Box Solver", emerald),
    ]
    for px, py, pw, txt, col in pills:
        fill_rect(px, py, pw, 38, white)
        stroke_rect(px, py, pw, 38, border, 1)
        draw_text(px + 11, py + 12, txt, 2, col, bold=True)

    cx, cy = 756, 68
    fill_rect(cx, cy, 380, 470, white)
    stroke_rect(cx, cy, 380, 470, border, 2)
    fill_rect(cx, cy, 380, 6, kraft)
    draw_text(cx + 22, cy + 24, "ISOMETRIC FIT * HOM-VASE-CER", 2, kraft_700, bold=True)

    vx, vy = cx + 22, cy + 52
    fill_rect(vx, vy, 336, 236, bg)
    stroke_rect(vx, vy, 336, 236, border, 1)

    ox, oy = cx, cy
    top_outer = [(ox + 190, oy + 82), (ox + 308, oy + 136), (ox + 190, oy + 190), (ox + 72, oy + 136)]
    left_outer = [(ox + 72, oy + 136), (ox + 190, oy + 190), (ox + 190, oy + 268), (ox + 72, oy + 214)]
    right_outer = [(ox + 308, oy + 136), (ox + 190, oy + 190), (ox + 190, oy + 268), (ox + 308, oy + 214)]
    fill_poly(top_outer, kraft, 0.12)
    fill_poly(left_outer, kraft, 0.08)
    fill_poly(right_outer, kraft, 0.16)
    stroke_poly(top_outer, kraft, 2)
    stroke_poly(left_outer, kraft, 2)
    stroke_poly(right_outer, kraft, 2)

    top_in = [(ox + 190, oy + 124), (ox + 268, oy + 160), (ox + 190, oy + 196), (ox + 112, oy + 160)]
    left_in = [(ox + 112, oy + 160), (ox + 190, oy + 196), (ox + 190, oy + 250), (ox + 112, oy + 214)]
    right_in = [(ox + 268, oy + 160), (ox + 190, oy + 196), (ox + 190, oy + 250), (ox + 268, oy + 214)]
    fill_poly(top_in, blue_t, 1.0)
    fill_poly(left_in, blue_l, 1.0)
    fill_poly(right_in, blue_r, 1.0)
    stroke_poly(top_in, cobalt, 1.8)
    stroke_poly(left_in, cobalt, 1.8)
    stroke_poly(right_in, cobalt, 1.8)

    fill_rect(cx + 198, cy + 64, 152, 26, crimson_bg)
    stroke_rect(cx + 198, cy + 64, 152, 26, crimson_bd, 1)
    draw_text(cx + 208, cy + 70, 'TRIM -0.50"', 2, crimson, bold=True)

    draw_text(cx + 22, cy + 312, "ACTUAL VS BILLABLE DIM", 2, muted, bold=True)
    fill_rect(cx + 22, cy + 338, 336, 22, recessed)
    fill_rect(cx + 22, cy + 338, 76, 22, ink)
    fill_rect(cx + 98, cy + 338, 234, 22, amber)
    draw_text(cx + 22, cy + 372, "Actual: 3.8 lb", 2, ink)
    draw_text(cx + 206, cy + 372, "DIM: 28 lb", 2, amber_txt, bold=True)

    fill_rect(cx + 22, cy + 404, 336, 46, emerald_bg)
    stroke_rect(cx + 22, cy + 404, 336, 46, emerald_bd, 1)
    draw_text(cx + 34, cy + 420, "Est. Savings: $18,288/yr", 2, emerald, bold=True)

    fill_rect(64, 560, 1072, 1, border)
    draw_text(64, 584, "dimfleet.rigorlabs.dev  *  100% Browser-Local  *  Free + $29 One-Time Pro", 2, muted, bold=True)

    def chunk(ctype, data):
        c = ctype + data
        return struct.pack(">I", len(data)) + c + struct.pack(">I", zlib.crc32(c) & 0xFFFFFFFF)

    raw = bytearray()
    stride = W * 3
    for y in range(H):
        raw.append(0)
        raw.extend(buf[y * stride : (y + 1) * stride])
    png = bytearray(b"\x89PNG\r\n\x1a\n")
    png.extend(chunk(b"IHDR", struct.pack(">IIBBBBB", W, H, 8, 2, 0, 0, 0)))
    png.extend(chunk(b"IDAT", zlib.compress(bytes(raw), 9)))
    png.extend(chunk(b"IEND", b""))
    out_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "public", "og-dimfleet.png")
    with open(out_path, "wb") as f:
        f.write(png)
    print(f"Wrote {out_path} ({len(png)} bytes)")


if __name__ == "__main__":
    main()
