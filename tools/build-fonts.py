#!/usr/bin/env python3
"""Bundle Inter + Vazirmatn into extension/css/fonts.css as inline woff2 data URIs.

Why data URIs instead of files: Chromium resolves relative url() inside injected
content-script CSS against the *page*, not the extension, so `../fonts/x.woff2`
404s there (Firefox would need web_accessible_resources). Inlining sidesteps both.

Input : .capture/inter.css, .capture/vazirmatn.css  (+ .capture/<slug>-N.woff2)
Output: extension/css/fonts.css
"""
import base64
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CAPTURE = ROOT / ".capture"
OUT_CSS = ROOT / "extension" / "css" / "fonts.css"

WANTED = {"latin", "latin-ext", "arabic"}
FAMILIES = [("inter", "Inter Var"), ("vazirmatn", "Vazirmatn Var")]

blocks = []
total = 0

for slug, family in FAMILIES:
    css = (CAPTURE / f"{slug}.css").read_text()
    parts = re.split(r"/\*\s*([a-z\-]+)\s*\*/", css)
    url_order = []
    for m in re.finditer(r"url\((https://[^)]+)\)", css):
        if m.group(1) not in url_order:
            url_order.append(m.group(1))
    index_of = {u: i for i, u in enumerate(url_order)}

    for i in range(1, len(parts) - 1, 2):
        subset, block = parts[i], parts[i + 1]
        if subset not in WANTED:
            continue
        url = re.search(r"url\((https://[^)]+)\)", block).group(1)
        urange = re.search(r"unicode-range:\s*([^;]+);", block).group(1).strip()
        src = CAPTURE / f"{slug}-{index_of[url]}.woff2"
        if not src.exists():
            print("missing", src)
            continue
        data = src.read_bytes()
        total += len(data)
        b64 = base64.b64encode(data).decode()
        blocks.append(
            "@font-face {\n"
            f"  font-family: '{family}';\n"
            "  font-style: normal;\n"
            "  font-weight: 100 900;\n"
            "  font-display: swap;\n"
            f"  src: url(data:font/woff2;base64,{b64}) format('woff2');\n"
            f"  unicode-range: {urange};\n"
            "}"
        )
        print(f"{family:14} {subset:10} {len(data):>7} bytes -> inlined")

header = (
    "/* Bundled UI fonts: Inter (Latin) + Vazirmatn (Persian/Arabic).\n"
    "   SIL Open Font License; subsets trimmed to latin, latin-ext and arabic.\n"
    "   Inlined as data URIs on purpose — see tools/build-fonts.py for why.\n"
    "   Generated file: edit the builder, not this CSS. */\n\n"
)
OUT_CSS.write_text(header + "\n\n".join(blocks) + "\n")
print(f"\nwrote {OUT_CSS.relative_to(ROOT)} — {len(blocks)} faces, {total/1024:.0f} KB of font data")
