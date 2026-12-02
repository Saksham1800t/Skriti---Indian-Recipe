"""Render assets/brand/skriti-logo-mark.svg into the app icon set.

Outputs (assets/images/):
  icon.png           1024x1024  full squircle mark (iOS / store icon)
  adaptive-icon.png  1024x1024  Android foreground only (transparent, inside the 66% safe zone);
                                the #9C4221 background colour is set in app.json
  splash-icon.png    1024x1024  mark on #FFF8F6 warm alabaster
  favicon.png          48x48

Renderer: `resvg-py` (prebuilt wheels, no native Cairo needed on Windows). Falls back to
`cairosvg` if resvg is unavailable. Build-time only - nothing here ships in the app bundle.

Run:  python -X utf8 scripts/generate_brand_assets.py
"""
from __future__ import annotations

import io
import re
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
MARK = ROOT / "assets" / "brand" / "skriti-logo-mark.svg"
OUT = ROOT / "assets" / "images"
TERRACOTTA = "#9C4221"
ALABASTER = "#FFF8F6"


def render(svg: str, size: int) -> Image.Image:
    try:
        import resvg_py

        data = bytes(resvg_py.svg_to_bytes(svg_string=svg, width=size, height=size))
    except ImportError:
        import cairosvg  # type: ignore

        data = cairosvg.svg2png(bytestring=svg.encode("utf-8"), output_width=size, output_height=size)
    return Image.open(io.BytesIO(data)).convert("RGBA")


def split_mark(svg: str) -> tuple[str, str]:
    """Return (background <rect>, glyph inner markup)."""
    bg = re.search(r'<rect id="bg"[^>]*/>', svg)
    glyph = re.search(r'<g id="glyph">(.*?)</g>\s*</svg>', svg, re.S)
    if not bg or not glyph:
        raise SystemExit("skriti-logo-mark.svg must contain <rect id=\"bg\"/> and <g id=\"glyph\">")
    return bg.group(0), glyph.group(1)


def wrap(inner: str) -> str:
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">{inner}</svg>'


def scaled_glyph(glyph: str, scale: float, dy: float = 0.0) -> str:
    # Glyph geometry is roughly centred around (512, 520). Scale about the canvas centre.
    off = 512 * (1 - scale)
    return f'<g transform="translate({off:.2f} {off + dy:.2f}) scale({scale})">{glyph}</g>'


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    svg = MARK.read_text(encoding="utf-8")
    bg, glyph = split_mark(svg)

    # 1. Store / iOS icon: full squircle-less square (OS applies its own mask) -> fill the canvas.
    square_bg = f'<rect width="1024" height="1024" fill="{TERRACOTTA}"/>'
    icon = render(wrap(square_bg + scaled_glyph(glyph, 0.96, 6)), 1024)
    icon.convert("RGB").save(OUT / "icon.png", optimize=True)

    # 2. Android adaptive foreground: transparent, glyph inside the 66% safe zone.
    adaptive = render(wrap(scaled_glyph(glyph, 0.62, 12)), 1024)
    adaptive.save(OUT / "adaptive-icon.png", optimize=True)

    # 3. Splash: squircle mark centred on warm alabaster.
    splash = render(wrap(f'<rect width="1024" height="1024" fill="{ALABASTER}"/>' + scaled_glyph(bg + glyph, 0.62)), 1024)
    splash.convert("RGB").save(OUT / "splash-icon.png", optimize=True)

    # 4. Favicon
    render(svg, 48).save(OUT / "favicon.png", optimize=True)

    # Clean up scaffold leftovers that Expo's template dropped in.
    for stale in ("android-icon-background.png", "android-icon-foreground.png", "android-icon-monochrome.png"):
        (OUT / stale).unlink(missing_ok=True)

    print("wrote:", ", ".join(sorted(p.name for p in OUT.glob("*.png"))))


if __name__ == "__main__":
    main()
