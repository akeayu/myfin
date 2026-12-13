#!/usr/bin/env bash
set -euo pipefail
APK="android/app/build/outputs/apk/debug/app-debug.apk"
LOG="/tmp/myfin-full-app-acceptance-logcat.txt"
test -s "$APK"
echo "MYFIN_FULL_APP_APK_SHA256=$(sha256sum "$APK" | awk '{print $1}')"
timeout 180s adb wait-for-device
timeout 180s adb shell 'until [ "$(getprop sys.boot_completed)" = "1" ]; do sleep 2; done'
timeout 240s adb install -r "$APK"
: > "$LOG"
adb logcat -b main -c
adb logcat -b main -v time > "$LOG" 2>&1 &
LOGCAT_PID=$!
trap 'kill "$LOGCAT_PID" 2>/dev/null || true; wait "$LOGCAT_PID" 2>/dev/null || true' EXIT
wait_marker(){
  local marker="$1"
  for attempt in $(seq 1 150); do
    if grep -Fq "$marker" "$LOG"; then echo "PASS: observed $marker"; return 0; fi
    if grep -Fq "MYFIN_FULL_APP_ACCEPTANCE:FAIL" "$LOG"; then cat "$LOG"; return 1; fi
    if [ "$attempt" -gt 20 ] && ! timeout 10s adb shell pidof com.myfin.app >/dev/null 2>&1; then
      timeout 30s adb logcat -b crash -d -v threadtime | tail -n 150 || true
      cat "$LOG"; return 1
    fi
    sleep 2
  done
  cat "$LOG"; return 1
}
timeout 120s adb shell am start -W -n com.myfin.app/.MainActivity
wait_marker "MYFIN_VISUAL_ACCEPTANCE:PASS"
timeout 30s adb exec-out screencap -p > /tmp/myfin-visual-dashboard.png
test -s /tmp/myfin-visual-dashboard.png
wait_marker "MYFIN_FULL_APP_ACCEPTANCE:FIRST_INSTALL_PASS"
timeout 60s adb shell am force-stop com.myfin.app
adb logcat -b main -c
: > "$LOG"
timeout 120s adb shell am start -W -n com.myfin.app/.MainActivity
wait_marker "MYFIN_FULL_APP_ACCEPTANCE:PROCESS_RESTART_PASS"
echo "PASS: full MYFIN app verified encrypted persistence, account lifecycle, workspace isolation, income/expense/transfer and idempotent process restart."
