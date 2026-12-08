#!/usr/bin/env python3
"""night-storefront.py - the home hero's night-time version of the storefront placeholder photo.

A deterministic "day for night" grade: no AI and nothing redrawn. Every output pixel comes from the same pixel of
assets/photos/storefront-placeholder.webp, so the signs' letters are the owner's own pixels. What gives off light
keeps its brightness and colour: the shop seen through the glass, the signs (every pixel brighter than their black
panel, so the letters, bevels and halo are untouched), the canopy lights, the uplights and the warm light they throw
on the stone and the pavement. Everything lit only by the dusk sky (the upper windows'
reflections, the tree, the stone, the pavement) is taken down about two stops, cooled and slightly desaturated. A
soft glow is added around the lights, and the frame gets a light vignette.

Needs Pillow (with WebP) and numpy.
  python3 tools/night-storefront.py [out.webp|out.png]   # default: assets/photos/storefront-night-placeholder.webp
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'assets/photos/storefront-placeholder.webp'
OUT = ROOT / 'assets/photos/storefront-night-placeholder.webp'

# regions as fractions of the frame (x0, y0, x1, y1), measured on the 1672 x 941 placeholder
SHOP = (0.236, 0.404, 0.897, 0.900)   # the shop seen through the glass front
SIGN_BAND = (0.205, 0.110, 0.950, 0.400)  # the black fascia: HIGH GRADE, the divider, CANNABIS, the canopy lights
BLADE = (0.058, 0.188, 0.192, 0.405)  # the projecting HIGH GRADE sign on the left
UPPER = (0.000, 0.000, 1.000, 0.112)  # the upper floor's windows, reflecting the dusk sky
TREE = (0.000, 0.000, 0.290, 0.330)   # the tree's crown, lit by the low sun

AMBIENT = 0.19            # exposure of what only the sky lit (about -2.4 stops, linear)
AMBIENT_UPPER = 0.07      # the upper windows: almost black, a trace of reflection left
COOL = np.array([0.80, 0.92, 1.28], dtype=np.float32)  # night tint of the ambient light (linear multipliers)
DESAT = 0.45              # how much colour the ambient light loses
GLOW = ((18, 0.20), (64, 0.14))  # (blur sigma px, strength) of the glow around the lights


def srgb_to_lin(c):
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4).astype(np.float32)


def lin_to_srgb(c):
    c = np.clip(c, 0.0, 1.0)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(c, 1 / 2.4) - 0.055).astype(np.float32)


def smooth(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def box_axis(a, r, axis):
    """Running mean over 2r+1 samples along one axis, edges repeated (float, so dark glow tails do not band)."""
    pad = [(0, 0)] * a.ndim
    pad[axis] = (r + 1, r)
    c = np.cumsum(np.pad(a, pad, mode='edge'), axis=axis, dtype=np.float64)
    n = a.shape[axis]
    hi = np.take(c, np.arange(2 * r + 1, 2 * r + 1 + n), axis=axis)
    lo = np.take(c, np.arange(0, n), axis=axis)
    return ((hi - lo) / (2 * r + 1)).astype(np.float32)


def blur(a, sigma):
    """Gaussian blur of a float HxW(x3) array: three box passes per axis, each of radius ~sigma."""
    r = max(1, int(round(sigma)))
    for axis in (0, 1):
        for _ in range(3):
            a = box_axis(a, r, axis)
    return a


def grade(src):
    s = np.asarray(src.convert('RGB'), dtype=np.float32) / 255.0
    h, w = s.shape[:2]
    v, u = np.mgrid[0:h, 0:w].astype(np.float32)
    u, v = u / w, v / h

    def box(r, f=0.012):
        x0, y0, x1, y1 = r
        return smooth(x0 - f, x0 + f, u) * (1 - smooth(x1 - f, x1 + f, u)) * smooth(y0 - f, y0 + f, v) * (1 - smooth(y1 - f, y1 + f, v))

    lin = srgb_to_lin(s)
    lum = lin @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)
    light = lin_to_srgb(lum)  # perceived lightness, 0..1
    r, g, b = s[..., 0], s[..., 1], s[..., 2]
    sat = (s.max(-1) - s.min(-1)) / (s.max(-1) + 1e-4)

    # what gives off light, or is lit by the shop's own lamps: warm (amber, R over G over B) and bright enough
    warm = smooth(0.36, 0.68, light) * smooth(-0.01, 0.07, r - g) * smooth(0.06, 0.24, r - b)
    # on the signs, everything brighter than the black panel: the letters, their bevels, the backlit halo
    lettering = smooth(0.16, 0.34, light)
    shop, band, blade, upper, tree = box(SHOP), box(SIGN_BAND), box(BLADE), box(UPPER, 0.02), box(TREE, 0.04)

    keep = np.maximum(warm, lettering * np.maximum(band, blade))  # the signs stay exactly as photographed
    keep = np.maximum(keep, shop * 0.93)                           # the shop stays lit
    keep = keep * (1.0 - tree * (1.0 - blade))                   # the sunlit crown goes dark (the blade sign stays)
    keep = keep * (1.0 - upper) + upper * warm * 0.6             # the upper windows keep only a warm lamp
    keep = np.clip(keep, 0.0, 1.0)[..., None]

    grey = lum[..., None]
    ambient = (grey + (lin - grey) * (1.0 - DESAT)) * COOL
    exposure = (AMBIENT * (1.0 - upper) + AMBIENT_UPPER * upper)[..., None]
    out = keep * lin + (1.0 - keep) * ambient * exposure

    # the glow: what stays lit, its brightest part, spread out; screened on, so the lights themselves never clip
    lights = out * smooth(0.55, 0.95, light)[..., None] * keep
    for sigma, strength in GLOW:
        halo = np.clip(strength * blur(lights, sigma), 0.0, 1.0)
        out = out + halo - out * halo

    # a light vignette, a little more at the top and the bottom edge
    d = np.sqrt(((u - 0.5) / 0.62) ** 2 + ((v - 0.52) / 0.58) ** 2)
    out = out * (1.0 - 0.38 * smooth(0.55, 1.15, d))[..., None]
    return Image.fromarray((lin_to_srgb(out) * 255.0 + 0.5).astype(np.uint8), 'RGB')


def main():
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else OUT
    night = grade(Image.open(SRC))
    if out.suffix.lower() == '.webp':
        night.save(out, 'WEBP', quality=86, method=6)
    else:
        night.save(out)
    print(f'{SRC.relative_to(ROOT)} -> {out.name} ({night.size[0]}x{night.size[1]})')


if __name__ == '__main__':
    main()
