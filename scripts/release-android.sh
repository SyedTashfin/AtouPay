#!/usr/bin/env bash
# Build a Play-ready Android release artifact (.aab) for ATouPay.
#
# The committed android/app/build.gradle historically signed release builds with
# the *debug* keystore, which is not publishable. This script refuses to run
# until a real upload keystore is configured, and it never stores passwords in
# the repo.
#
# One-time setup (run once, keep the keystore and passwords safe):
#
#   keytool -genkeypair -v \
#     -keystore ~/.atoupay/atoupay-upload.jks \
#     -alias atoupay-upload \
#     -keyalg RSA -keysize 4096 -validity 10000 \
#     -dname "CN=ATouPay, O=AtouPay, L=Nouakchott, C=MR"
#
# Then export before building:
#
#   export ATOUPAY_KEYSTORE=~/.atoupay/atoupay-upload.jks
#   export ATOUPAY_KEY_ALIAS=atoupay-upload
#   export ATOUPAY_STORE_PASSWORD='...'
#   export ATOUPAY_KEY_PASSWORD='...'
#
# Usage:
#   scripts/release-android.sh            # builds app-release.aab
#   scripts/release-android.sh --apk      # builds a release APK instead (side-load QA)
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

missing=()
[ -n "${ATOUPAY_KEYSTORE:-}" ] || missing+=("ATOUPA_KEYSTORE")
[ -n "${ATOUPAY_KEY_ALIAS:-}" ] || missing+=("ATOUPAY_KEY_ALIAS")
[ -n "${ATOUPAY_STORE_PASSWORD:-}" ] || missing+=("ATOUPAY_STORE_PASSWORD")
[ -n "${ATOUPAY_KEY_PASSWORD:-}" ] || missing+=("ATOUPAY_KEY_PASSWORD")
[ -f "${ATOUPAY_KEYSTORE:-/nonexistent}" ] || missing+=("keystore file missing at ${ATOUPAY_KEYSTORE:-<unset>}")

if [ "${#missing[@]}" -gt 0 ]; then
  cat >&2 <<EOF
Refusing to build: no real upload keystore configured.

Missing: ${missing[*]}

A debug-signed artifact cannot be uploaded to Google Play. See the setup block
at the top of this script, then export the four variables and re-run.
EOF
  exit 1
fi

# The production variant is the only one allowed to reach a store, and the
# release gate in app.config.js requires the backend switch to be on.
export APP_VARIANT="${APP_VARIANT:-production}"
export EXPO_PUBLIC_USE_BACKEND=true
export EXPO_PUBLIC_ENABLE_DEV_TOOLS=false
if [ -z "${EXPO_PUBLIC_API_BASE_URL:-}" ]; then
  echo "ERROR: set EXPO_PUBLIC_API_BASE_URL to the deployed backend URL (https://...)" >&2
  exit 1
fi

TASK="bundleRelease"
EXT="aab"
if [ "${1:-}" = "--apk" ]; then
  TASK="assembleRelease"
  EXT="apk"
fi

echo "Building $TASK (APP_VARIANT=$APP_VARIANT) against $EXPO_PUBLIC_API_BASE_URL"
cd android

export JAVA_HOME="${JAVA_HOME:-$(/usr/libexec/java_home -v 17 2>/dev/null || printf %s /opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home)}"
export ANDROID_SDK_ROOT="${ANDROID_SDK_ROOT:-$HOME/Library/Android/sdk}"
export ANDROID_HOME="${ANDROID_HOME:-$ANDROID_SDK_ROOT}"

./gradlew "$TASK" \
  -PreactNativeArchitectures=arm64-v8a,armeabi-v7a,x86_64 \
  -Pandroid.enableMinifyInReleaseBuilds=true \
  -Pandroid.enableShrinkResourcesInReleaseBuilds=true

OUT="$ROOT/android/app/build/outputs"
echo
echo "Artifacts:"
find "$OUT" -name "*.${EXT}" -newermt '-10 minutes' -print
echo
echo "Next: upload to the Play Console internal testing track, then run the"
echo "pre-launch report before promoting."
