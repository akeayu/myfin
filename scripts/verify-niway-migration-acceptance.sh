#!/usr/bin/env bash
set -euo pipefail
APK="android/app/build/outputs/apk/debug/app-debug.apk"
test -s "$APK"
AAPT="$(find "${ANDROID_SDK_ROOT:-${ANDROID_HOME}}/build-tools" -type f -name aapt -perm -111 | sort -V | tail -n 1)"
test -x "$AAPT"
"$AAPT" dump badging "$APK" | grep -F "package: name='com.niway.app'"
adb install -r "$APK"
adb shell pm path com.niway.app | grep -F "package:"
adb logcat -c
wait_for_marker() {
  local marker="$1"
  for attempt in $(seq 1 90); do
    if adb logcat -d -s NIWAY_MIGRATION_ACCEPTANCE:I '*:S' | grep -q "$marker"; then return 0; fi
    sleep 1
  done
  adb logcat -d -s NIWAY_MIGRATION_ACCEPTANCE:I '*:S'
  echo "FAIL: missing emulator marker $marker"
  exit 1
}
adb shell monkey -p com.niway.app 1 >/dev/null
wait_for_marker "NIWAY_MIGRATION_GATE_ACCEPTANCE:PASS"
wait_for_marker "NIWAY_MIGRATION_JOURNAL_ACCEPTANCE:PASS"
adb shell am force-stop com.niway.app
sleep 2
adb shell monkey -p com.niway.app 1 >/dev/null
wait_for_marker "NIWAY_MIGRATION_RESTART_ACCEPTANCE:PASS"
echo "PASS: NIWAY application ID, native plugin registration, first-run import gate, no premature finance database creation, durable journal promotion, and fresh-install decision persistence across process restart."
