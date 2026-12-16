#!/usr/bin/env python3
"""Resize icon-source.png into extension manifest sizes."""
from __future__ import annotations

import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "rocket-persian-chrome" / "assets" / "icons"
SIZES = (16, 32, 48, 128)


def load_source(path: Path) -> Image.Image:
    img = Image.open(path)
    if img.mode not in ("RGB", "RGBA"):
        img = img.convert("RGBA")
    elif img.mode == "RGB":
        img = img.convert("RGBA")
    w, h = img.size
    side = min(w, h)
    left = (w - side) // 2
    top = (h - side) // 2
    return img.crop((left, top, left + side, top + side))


def main() -> None:
    src_arg = Path(sys.argv[1]) if len(sys.argv) > 1 else OUT / "icon-source.png"
    if not src_arg.is_file():
        raise SystemExit(f"Source image not found: {src_arg}")

    OUT.mkdir(parents=True, exist_ok=True)
    master = load_source(src_arg)
    master.save(OUT / "icon-source.png", optimize=True)

    for dim in SIZES:
        out = master.resize((dim, dim), Image.Resampling.LANCZOS)
        path = OUT / f"icon-{dim}.png"
        out.save(path, optimize=True)
        print("wrote", path)

    print("wrote", OUT / "icon-source.png")


if __name__ == "__main__":
    main()