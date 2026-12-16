#!/usr/bin/env bash
# Upload extension zips to GitHub Releases (used by .github/workflows/release.yml).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

: "${GITHUB_SHA:?GITHUB_SHA is required}"
: "${GH_TOKEN:?GH_TOKEN is required}"

VERSION=$(python3 -c "import json; print(json.load(open('rocket-persian-chrome/manifest.json'))['version'])")
TAG="v${VERSION}"
SHORT_SHA="${GITHUB_SHA:0:7}"
TITLE="راکت‌چت فارسی ${VERSION}"

ASSETS=(
  "dist/rocket-persian-chrome.zip"
  "dist/rocket-persian-firefox.zip"
  "dist/rocket-persian-safari.zip"
  "dist/rocket-persian-chrome-${VERSION}.zip"
  "dist/rocket-persian-firefox-${VERSION}.zip"
  "dist/rocket-persian-safari-${VERSION}.zip"
)

for asset in "${ASSETS[@]}"; do
  if [[ ! -f "$asset" ]]; then
    echo "ERROR: missing release asset: $asset (run tools/pack.sh first)" >&2
    exit 1
  fi
done

NOTES_FILE="$(mktemp)"
trap 'rm -f "$NOTES_FILE"' EXIT
cat >"$NOTES_FILE" <<EOF
بسته‌های نصب برای کروم، فایرفاکس و سافاری.

- **کروم / اج:** \`rocket-persian-chrome.zip\`
- **فایرفاکس:** \`rocket-persian-firefox.zip\`
- **سافاری:** \`rocket-persian-safari.zip\`

نسخه manifest: \`${VERSION}\` — commit \`${SHORT_SHA}\` روی \`main\`.
با هر پوش روی \`main\` همین فایل‌ها و این تگ به‌روز می‌شوند.
EOF

export GH_TOKEN

if gh release view "$TAG" >/dev/null 2>&1; then
  echo "Updating existing release $TAG"
  gh release upload "$TAG" "${ASSETS[@]}" --clobber
  gh release edit "$TAG" --title "$TITLE" --notes-file "$NOTES_FILE" --latest
else
  echo "Creating release $TAG"
  gh release create "$TAG" "${ASSETS[@]}" --title "$TITLE" --notes-file "$NOTES_FILE" --latest --target "$GITHUB_SHA"
fi

git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
git tag -f "$TAG" "$GITHUB_SHA"
git push origin "refs/tags/${TAG}" --force

URL="$(gh release view "$TAG" --json url -q .url)"
echo "Published: $URL"
if [[ -n "${GITHUB_OUTPUT:-}" ]]; then
  echo "release_url=$URL" >>"$GITHUB_OUTPUT"
fi