#!/usr/bin/env bash
# Copy shared Rocket Persian sources from Chrome tree to Firefox & Safari folders.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SRC="$ROOT/rocket-persian-chrome"
DESTS=( "$ROOT/rocket-persian-firefox" "$ROOT/rocket-persian-safari" )

for dest in "${DESTS[@]}"; do
  mkdir -p "$dest"
  rsync -a --delete \
    --exclude 'manifest.json' \
    --exclude 'README.md' \
    "$SRC/" "$dest/"
  echo "Synced → $dest"
done

python3 - "$ROOT" <<'PY'
import json
from pathlib import Path
root = Path(__import__("sys").argv[1])
ver = json.loads((root / "rocket-persian-chrome" / "manifest.json").read_text())["version"]
for rel in ("rocket-persian-firefox/manifest.json", "rocket-persian-safari/manifest.json"):
    path = root / rel
    data = json.loads(path.read_text())
    if data.get("version") == ver:
        continue
    data["version"] = ver
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n")
    print(f"Version {ver} → {rel}")
PY

echo "Done. Chrome manifest: $SRC/manifest.json"