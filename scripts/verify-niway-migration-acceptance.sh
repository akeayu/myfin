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
launch_and_wait() {
  adb shell monkey -p com.niway.app 1 >/dev/null
  for attempt in $(seq 1 90); do
    if adb logcat -d -s NIWAY_MIGRATION_ACCEPTANCE:I '*:S' | grep -q 'NIWAY_MIGRATION_JOURNAL_ACCEPTANCE:PASS'; then
      return 0
    fi
    sleep 1
  done
  adb logcat -d -s NIWAY_MIGRATION_ACCEPTANCE:I '*:S'
  echo "FAIL: native NIWAY migration journal bridge did not complete."
  exit 1
}
launch_and_wait
adb shell am force-stop com.niway.app
sleep 2
launch_and_wait
COUNT="$(adb logcat -d -s NIWAY_MIGRATION_ACCEPTANCE:I '*:S' | grep -c 'NIWAY_MIGRATION_JOURNAL_ACCEPTANCE:PASS' || true)"
test "$COUNT" -ge 2
echo "PASS: NIWAY application ID, native migration plugin, durable journal promotion, fresh-install decision, and process-restart persistence."
