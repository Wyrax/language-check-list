#!/usr/bin/env sh
# Renders tools/thumbnail.html to app/thumb.png and app/thumb-dark.png (1200×630) with headless Chrome.
# Uses its own throwaway profile so a running Chrome is left alone. Fonts load from Google Fonts.
set -e
here=$(cd "$(dirname "$0")" && pwd)
app="$here/../app"
chrome=${CHROME:-"/c/Program Files/Google/Chrome/Application/chrome.exe"}
profile=$(mktemp -d)
src="file:///$(cd "$here" && pwd -W 2>/dev/null || pwd)/thumbnail.html"
for v in light dark; do
  out="$app/thumb.png"; [ "$v" = dark ] && out="$app/thumb-dark.png"
  "$chrome" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
    --user-data-dir="$profile" --window-size=1200,630 --virtual-time-budget=8000 \
    --screenshot="$(cygpath -w "$out" 2>/dev/null || echo "$out")" "$src?$v"
done
rm -rf "$profile"
