#!/usr/bin/env bash
# Zip Chrome, Firefox, and Safari extension folders for GitHub Releases.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SRC="$ROOT/rocket-persian-chrome"
OUT="$ROOT/dist"
VERSION=$(python3 -c "import json;print(json.load(open('$SRC/manifest.json'))['version'])")

"$ROOT/scripts/sync-browser-extensions.sh"

mkdir -p "$OUT"
rm -f "$OUT"/rocket-persian-*.zip

pack_one() {
  local dir="$1"
  local zipname="$2"
  local zipfile="$OUT/$zipname"
  rm -f "$zipfile"
  (
    cd "$ROOT/$dir"
    zip -qr "$zipfile" . -x "*.DS_Store" -x "__MACOSX/*"
  )
  python3 - "$zipfile" "$VERSION" <<'PY'
import json, sys, zipfile
path, ver = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(path) as zf:
    names = zf.namelist()
    if "manifest.json" not in names:
        sys.exit(f"ERROR: manifest.json missing at zip root in {path}")
    manifest = json.loads(zf.read("manifest.json"))
    if manifest.get("version") != ver:
        sys.exit(f"ERROR: {path} version {manifest.get('version')!r} != {ver!r}")
print(f"built {path} ({ver}, {len(names)} files)")
PY
  cp -f "$zipfile" "$OUT/${zipname%.zip}-$VERSION.zip"
}

pack_one rocket-persian-chrome rocket-persian-chrome.zip
pack_one rocket-persian-firefox rocket-persian-firefox.zip
pack_one rocket-persian-safari rocket-persian-safari.zip

echo "VERSION=$VERSION"
echo "dist: $OUT"
ls -lh "$OUT"/rocket-persian-*.zip
