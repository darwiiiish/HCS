#!/usr/bin/env bash
# The App Store screenshots, on the sizes App Store Connect requires: the
# 6.9" iPhone and the 13" iPad. Each simulator runs
# integration_test/store_screenshots_test.dart, and every screen it says is
# ready is captured into store/app-store/screenshots/<device>/.
#
#   tool/ios_store_screenshots.sh
set -euo pipefail
cd "$(dirname "$0")/.."

shoot() {
  local device="$1" folder="$2"
  local id
  id=$(xcrun simctl list devices available | grep -F "$device (" | head -1 |
    sed -E 's/.*\(([0-9A-F-]{36})\).*/\1/')
  if [[ -z "$id" ]]; then
    echo "No simulator named $device; add it in Xcode, Settings, Components." >&2
    exit 1
  fi
  xcrun simctl boot "$id" 2>/dev/null || true
  xcrun simctl bootstatus "$id" >/dev/null
  # The status bar Apple's own screenshots have.
  xcrun simctl status_bar "$id" override --time 9:41 --batteryState charged \
    --batteryLevel 100 --cellularBars 4 --wifiBars 3
  # Absolute: simctl does not resolve a path from this folder.
  local out="$PWD/store/app-store/screenshots/$folder"
  mkdir -p "$out"
  flutter test integration_test/store_screenshots_test.dart -d "$id" 2>&1 |
    while IFS= read -r line; do
      echo "$line"
      if [[ "$line" =~ STORE_SHOT\ ([a-z0-9-]+) ]]; then
        xcrun simctl io "$id" screenshot "$out/${BASH_REMATCH[1]}.png" >/dev/null ||
          echo "Could not capture ${BASH_REMATCH[1]}" >&2
      fi
    done
  xcrun simctl status_bar "$id" clear
  xcrun simctl shutdown "$id"
}

shoot "iPhone 17 Pro Max" iphone-6.9
shoot "iPad Pro 13-inch (M5)" ipad-13
