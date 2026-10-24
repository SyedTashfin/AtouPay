#!/usr/bin/env bash
# Build + install + launch the ATouPay dev client on an iOS simulator.
#
# Why this exists: Xcode 27 removed Simulator.app (replaced by DeviceHub.app),
# so `npx expo run:ios` fails with "Can't determine id of Simulator app".
# This script drives xcodebuild + simctl directly and then points the dev
# client at the Metro server.
#
# Note on the port: this machine has occasionally had an unrelated ssh forward
# squatting on 127.0.0.1:8081 (a remote Apache server). The simulator resolves
# `localhost` to 127.0.0.1, so pointing the dev client at a squatted port sends
# it to the wrong server. We therefore probe for a *live Metro* on the candidate
# ports instead of trusting 8081 blindly.
#
# Usage:
#   scripts/dev-ios.sh              # incremental debug build + launch
#   CLEAN=1 scripts/dev-ios.sh      # wipe DerivedData for the app first
#
# Prereqs: Metro running (npm run start) and the backend on :3001.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

SIM_NAME="${SIM_NAME:-ATouPay iPhone 17}"
RUNTIME="${RUNTIME:-com.apple.CoreSimulator.SimRuntime.iOS-26-4}"
DEVTYPE="${DEVTYPE:-com.apple.CoreSimulator.SimDeviceType.iPhone-17}"
BUNDLE_ID="${BUNDLE_ID:-com.atoupay.mobile.dev}"
SCHEME="${SCHEME:-ATouPayDev}"
DERIVED="${DERIVED:-$ROOT/ios/build}"

# Prefer an explicit METRO_PORT, then whichever candidate is actually serving
# Metro (/status answers 200), then the Expo default.
choose_metro_port() {
  if [ -n "${METRO_PORT:-}" ]; then echo "$METRO_PORT"; return; fi
  for p in 8081 8082 8083; do
    if curl -sf -m 2 "http://127.0.0.1:${p}/status" >/dev/null 2>&1; then
      echo "$p"; return
    fi
  done
  echo 8081
}
METRO_PORT="$(choose_metro_port)"

command -v xcodebuild >/dev/null || { echo "xcodebuild not found"; exit 1; }

udid_for_name() {
  xcrun simctl list devices available \
    | grep -F "$SIM_NAME (" \
    | head -1 \
    | sed -E 's/.*\(([0-9A-F-]{36})\).*/\1/'
}

UDID="$(udid_for_name || true)"
if [ -z "${UDID:-}" ]; then
  echo "Creating simulator: $SIM_NAME"
  UDID="$(xcrun simctl create "$SIM_NAME" "$DEVTYPE" "$RUNTIME")"
fi
echo "Simulator: $SIM_NAME ($UDID)"

if ! xcrun simctl list devices booted | grep -q "$UDID"; then
  echo "Booting simulator..."
  xcrun simctl boot "$UDID" || true
  xcrun simctl bootstatus "$UDID" -b >/dev/null
fi

if ! curl -sf "http://127.0.0.1:${METRO_PORT}/status" >/dev/null 2>&1; then
  echo "WARNING: Metro is not answering on :${METRO_PORT}. Run 'npm run start' in another terminal."
fi

if [ "${CLEAN:-0}" = "1" ]; then
  echo "Cleaning derived data at $DERIVED"
  rm -rf "$DERIVED"
fi

echo "Building $SCHEME (Debug, iphonesimulator)..."
xcodebuild \
  -workspace ios/ATouPayDev.xcworkspace \
  -scheme "$SCHEME" \
  -configuration Debug \
  -sdk iphonesimulator \
  -destination "id=$UDID" \
  -derivedDataPath "$DERIVED" \
  build 2>&1 | tail -15

APP="$DERIVED/Build/Products/Debug-iphonesimulator/$SCHEME.app"
[ -d "$APP" ] || { echo "Build product missing: $APP"; exit 1; }

xcrun simctl install "$UDID" "$APP"
xcrun simctl launch "$UDID" "$BUNDLE_ID" >/dev/null
sleep 2
xcrun simctl openurl "$UDID" "atoupay://expo-development-client/?url=http%3A%2F%2F127.0.0.1%3A${METRO_PORT}"

echo
echo "ATouPay Dev is launching."
echo "If iOS shows 'Open in \"ATouPay Dev\"?' tap Open once — after that the app"
echo "reconnects to Metro on :${METRO_PORT} by itself for fast refresh."
