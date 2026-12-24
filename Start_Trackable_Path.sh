#!/usr/bin/env bash
# Trackable Path - Linux launcher (Linux Mint / Debian and compatible desktops)
# Opens the local app in a dedicated browser window when possible.

set -u

DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
APP="$DIR/index.html"

if [ ! -f "$APP" ]; then
  printf '\nERROR: index.html not found in the application folder.\nCopy or extract the complete Trackable Path folder and try again.\n\n' >&2
  exit 1
fi

# Build a file:// URL from the app path (percent-encode spaces and special characters)
if command -v python3 >/dev/null 2>&1; then
  URL="$(python3 - "$APP" <<'PY'
import pathlib, sys, urllib.parse
print('file://' + urllib.parse.quote(str(pathlib.Path(sys.argv[1]).resolve())))
PY
)"
else
  URL="file://$(printf '%s' "$APP" | sed 's/ /%20/g')"
fi

for browser in brave-browser brave brave-origin chromium chromium-browser google-chrome google-chrome-stable microsoft-edge microsoft-edge-stable; do
  if command -v "$browser" >/dev/null 2>&1; then
    "$browser" --app="$URL" --window-size=1460,980 >/dev/null 2>&1 &
    exit 0
  fi
done

if command -v xdg-open >/dev/null 2>&1; then
  xdg-open "$APP" >/dev/null 2>&1 &
  exit 0
fi

printf 'No supported browser found. Open this file in your browser:\n%s\n' "$APP" >&2
exit 1