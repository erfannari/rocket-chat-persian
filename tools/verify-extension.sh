#!/usr/bin/env bash
# End-to-end check that the packed extension actually injects the theme.
# Builds a throwaway copy whose manifest also matches the local fixture, then
# launches Chromium (new headless supports extensions) and inspects the DOM.
set -uo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
CHROME="/Users/erfanhooman/.hermes/tools/chromium-1248/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing"
WORK="$ROOT/.capture/verify"
EXT="$WORK/ext"
OUT="$WORK/out"
URL="${1:-http://127.0.0.1:8899/fixture/index.html}"

rm -rf "$WORK"
mkdir -p "$EXT" "$OUT"
cp -R "$ROOT/rocket-persian-chrome/." "$EXT/"

python3 - "$EXT/manifest.json" "$URL" <<'PY'
import json, sys
from urllib.parse import urlparse

path, url = sys.argv[1], sys.argv[2]
m = json.load(open(path))
origin = urlparse(url)
pattern = f"{origin.scheme}://{origin.hostname}:{origin.port}/*" if origin.port else f"{origin.scheme}://{origin.hostname}/*"
m["host_permissions"] = list({*m.get("host_permissions", []), pattern})
# The merged build has no content_scripts: xt-theme CSS/JS are injected at runtime via
# the scripting API once the user grants a site, so there may be nothing to rewrite.
for cs in m.get("content_scripts", []):
    cs["matches"] = list({*cs.get("matches", []), pattern})
for war in m.get("web_accessible_resources", []):
    war["matches"] = list({*war.get("matches", []), pattern})
# local test builds do not need the gecko id
m.pop("browser_specific_settings", None)
json.dump(m, open(path, "w"), indent=2)
print("manifest matches:", m["content_scripts"][0]["matches"])
PY

# the fixture is served by the dev server on :8899; start it if it is not running
if ! curl -s -m 2 -o /dev/null "http://127.0.0.1:8899/fixture/index.html"; then
  echo "== starting dev server on :8899"
  (cd "$ROOT" && nohup python3 tools/devserver.py >"$WORK/devserver.log" 2>&1 & echo $! >"$WORK/devserver.pid")
  for i in $(seq 1 15); do
    curl -s -m 2 -o /dev/null "http://127.0.0.1:8899/fixture/index.html" && break || sleep 1
  done
fi

echo "== launching headless chromium with the extension"
"$CHROME" \
  --headless=new \
  --disable-gpu \
  --no-first-run \
  --no-default-browser-check \
  --user-data-dir="$WORK/profile" \
  --load-extension="$EXT" \
  --disable-extensions-except="$EXT" \
  --window-size=1440,900 \
  --virtual-time-budget=8000 \
  --screenshot="$OUT/shot.png" \
  --dump-dom \
  "$URL" > "$OUT/dom.html" 2>"$OUT/chrome.log"

echo "== assertions"
python3 - "$OUT/dom.html" "$OUT/shot.png" <<'PY'
import re, sys
from pathlib import Path

dom = Path(sys.argv[1]).read_text(errors="replace")
shot = Path(sys.argv[2])
checks = {
    "theme attribute on <html>": bool(re.search(r'<html[^>]*data-xt-theme="telegram-night"', dom)),
    "bubbles flag on <html>": bool(re.search(r'data-xt-bubbles="on"', dom)),
    "wall flag present": bool(re.search(r'data-xt-wall="', dom)),
    "bundled Inter face loaded": 'inter=1' in dom,
    "bundled Vazirmatn face loaded": 'vazirmatn=1' in dom,
    "screenshot written": shot.exists() and shot.stat().st_size > 20000,
}
ok = True
for name, passed in checks.items():
    print(("  PASS  " if passed else "  FAIL  ") + name)
    ok = ok and passed
print("result:", "PASS" if ok else "FAIL")
print("screenshot:", shot, shot.stat().st_size if shot.exists() else 0, "bytes")
sys.exit(0 if ok else 1)
PY
RC=$?
if [ -f "$WORK/devserver.pid" ]; then
  kill "$(cat "$WORK/devserver.pid")" 2>/dev/null || true
fi
exit $RC
