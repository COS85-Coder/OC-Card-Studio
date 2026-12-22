#!/usr/bin/env python3
"""Build the single-file offline app.

Bundles src/* (template, CSS, themes, demo art, renderer, app) into
./index.html in the repository root, which is also what GitHub Pages serves.

Usage:  python3 build.py
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SRC = ROOT / "src"
OUT_HTML = ROOT / "index.html"


def main():
    tpl = (SRC / "template.html").read_text(encoding="utf-8")
    parts = {
        "/*__INLINE_CSS__*/": "styles.css",
        "/*__INLINE_THEMES__*/": "themes.js",
        "/*__INLINE_DEMO_ART__*/": "demo-art.js",
        "/*__INLINE_RENDERER__*/": "renderer.js",
        "/*__INLINE_APP__*/": "app.js",
    }
    bundled = tpl
    for marker, filename in parts.items():
        if marker not in bundled:
            raise SystemExit(f"Marker {marker} not found in src/template.html")
        bundled = bundled.replace(marker, (SRC / filename).read_text(encoding="utf-8"))

    OUT_HTML.write_text(bundled, encoding="utf-8")
    print(f"Built {OUT_HTML} ({OUT_HTML.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
