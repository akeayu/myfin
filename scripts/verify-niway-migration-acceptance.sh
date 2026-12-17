#!/usr/bin/env bash
set -Eeuo pipefail
ARTIFACTS="acceptance-artifacts"
mkdir -p "$ARTIFACTS"
exec > >(tee -a "$ARTIFACTS/emulator-acceptance.log") 2>&1
APK="android/app/build/outputs/apk/debug/app-debug.apk"
BASELINE="$ARTIFACTS/myfin-debug-baseline.apk"
REPORT="$ARTIFACTS/acceptance-report.txt"
: > "$REPORT"
pass(){ echo "PASS: $*" | tee -a "$REPORT"; }
fail(){ echo "FAIL: $*" | tee -a "$REPORT"; }
blocked(){ echo "BLOCKED: $*" | tee -a "$REPORT"; }
trap 'status=$?; echo "workflow_exit_code=$status" >> "$REPORT"; adb logcat -d > "$ARTIFACTS/logcat-full.txt" 2>/dev/null || true; exit "$status"' EXIT

test -s "$APK"
test -s "$BASELINE"
AAPT="$(find "${ANDROID_SDK_ROOT:-${ANDROID_HOME}}/build-tools" -type f -name aapt -perm -111 | sort -V | tail -n 1)"
test -x "$AAPT"
"$AAPT" dump badging "$BASELINE" | grep -F "package: name='com.myfin.app'"
"$AAPT" dump badging "$APK" | grep -F "package: name='com.niway.app'"
pass "Candidate package is com.niway.app; isolated baseline package is com.myfin.app"

# Install a synthetic, deterministic debug MYFIN app alongside NIWAY. This is
# not the user's device and never imports production MYFIN files or credentials.
adb install "$BASELINE"
adb shell pm path com.myfin.app | tee "$ARTIFACTS/myfin-package-before.txt" | grep -F "package:"
adb shell monkey -p com.myfin.app 1 >/dev/null
sleep 8
adb shell run-as com.myfin.app sh -c 'mkdir -p files/niway-acceptance && echo eyJmaXh0dXJlSWQiOiJuaXdheS1teWZpbi1kZWJ1Zy1wcmVzZXJ2YXRpb24tdjEiLCJvd25lcklkIjoibml3YXktY2ktb3duZXItMDAwMSIsImJhbGFuY2VNaW5vciI6MTIzNDU2NywiY3VycmVuY3kiOiJFVEIifQ== | base64 -d > files/niway-acceptance/baseline.json'
adb shell run-as com.myfin.app sha256sum files/niway-acceptance/baseline.json | tee "$ARTIFACTS/myfin-sentinel-before.sha256"
python3 - <<'PY'
import sqlite3
path = "acceptance-artifacts/myfin-baseline-fixture.sqlite"
db = sqlite3.connect(path)
db.execute("PRAGMA journal_mode=DELETE")
db.execute("PRAGMA synchronous=OFF")
db.execute("CREATE TABLE acceptance_accounts (id TEXT PRIMARY KEY, currency TEXT NOT NULL, balance_minor INTEGER NOT NULL)")
db.execute("CREATE TABLE acceptance_transactions (id TEXT PRIMARY KEY, account_id TEXT NOT NULL, amount_minor INTEGER NOT NULL, memo TEXT NOT NULL)")
db.execute("INSERT INTO acceptance_accounts VALUES ('baseline-account-001','ETB',1234567)")
db.execute("INSERT INTO acceptance_transactions VALUES ('baseline-transaction-001','baseline-account-001',2500,'synthetic CI fixture')")
db.commit()
db.execute("VACUUM")
db.close()
PY
adb shell run-as com.myfin.app mkdir -p databases
adb exec-in run-as com.myfin.app sh -c 'cat > databases/niway_acceptance_fixture.sqlite' < "$ARTIFACTS/myfin-baseline-fixture.sqlite"
adb shell run-as com.myfin.app sh -c 'if [ -d databases ]; then find databases -type f -exec sha256sum {} + | sort; fi'
adb shell run-as com.myfin.app sh -c 'if [ -d databases ]; then ls -1 databases | sort; fi'
pass "Synthetic MYFIN debug baseline installed and pre-NIWAY package/database inventory captured"

# Start from a clean NIWAY install; no MYFIN uninstall or data-clearing command is used.
adb install "$APK"
adb shell pm path com.niway.app | grep -F "package:"
adb logcat -c
wait_for_marker(){
  local marker="$1"
  for attempt in $(seq 1 120); do
    if adb logcat -d -s NIWAY_MIGRATION_ACCEPTANCE:I '*:S' | grep -q "$marker"; then
      echo "$marker" | tee -a "$REPORT"
      return 0
    fi
    sleep 1
  done
  adb logcat -d -s NIWAY_MIGRATION_ACCEPTANCE:I '*:S' | tee "$ARTIFACTS/acceptance-marker-timeout.log"
  fail "Missing Android acceptance marker: $marker"
  return 1
}
adb shell monkey -p com.niway.app 1 >/dev/null
wait_for_marker "NIWAY_MIGRATION_GATE_ACCEPTANCE:PASS" && pass "No premature empty finance database creation / startup import gate marker"
wait_for_marker "NIWAY_MIGRATION_JOURNAL_ACCEPTANCE:PASS" && pass "Native multi-database journal startup checkpoint marker"

# Exercise real Android document picker surface; app-level SAF selection remains
# separately required and is not inferred from opening the system picker.
adb shell am start -a android.intent.action.OPEN_DOCUMENT -c android.intent.category.OPENABLE -t application/json >/dev/null
sleep 3
adb shell dumpsys activity activities | grep -E 'DocumentsUI|ACTION_OPEN_DOCUMENT|OPEN_DOCUMENT' | tee "$ARTIFACTS/saf-picker-activity.txt" || true
if grep -Eqi 'DocumentsUI|OPEN_DOCUMENT' "$ARTIFACTS/saf-picker-activity.txt"; then
  pass "Android Storage Access Framework document picker surfaced"
else
  fail "Android document picker did not surface"
fi
adb shell input keyevent 4

adb shell am force-stop com.niway.app
sleep 2
adb shell monkey -p com.niway.app 1 >/dev/null
wait_for_marker "NIWAY_MIGRATION_RESTART_ACCEPTANCE:PASS" && pass "Process restart journal recovery marker"

# Compare MYFIN package path, sentinel content, and database inventory after NIWAY
# has run. The test fails on any difference; it never clears MYFIN app data.
adb shell pm path com.myfin.app | tee "$ARTIFACTS/myfin-package-after.txt"
diff -u "$ARTIFACTS/myfin-package-before.txt" "$ARTIFACTS/myfin-package-after.txt"
adb shell run-as com.myfin.app sha256sum files/niway-acceptance/baseline.json | tee "$ARTIFACTS/myfin-sentinel-after.sha256"
diff -u "$ARTIFACTS/myfin-sentinel-before.sha256" "$ARTIFACTS/myfin-sentinel-after.sha256"
adb shell run-as com.myfin.app sh -c 'if [ -d databases ]; then find databases -type f -exec sha256sum {} + | sort; fi'
adb shell run-as com.myfin.app sh -c 'if [ -d databases ]; then ls -1 databases | sort; fi'
diff -u "$ARTIFACTS/myfin-databases-before.txt" "$ARTIFACTS/myfin-databases-after.txt"
diff -u "$ARTIFACTS/myfin-database-names-before.txt" "$ARTIFACTS/myfin-database-names-after.txt"
adb shell pm list packages | grep -E 'package:(com\.myfin\.app|com\.niway\.app)' | tee "$ARTIFACTS/installed-packages-after.txt"
pass "MYFIN debug package, sentinel data, and database inventory unchanged after NIWAY run"

# The current repository has no deterministic encrypted V1/V2 fixture pair that
# can be opened by the app's production import UI on emulator. Do not turn
# unit-level crypto tests or a picker launch into a false Android restore PASS.
blocked "V1 personal-backup restore: fixture-driven Android import UI/API not wired into emulator acceptance"
blocked "V2 multi-database restore: encrypted multi-DB fixture and per-database post-restore assertions not wired into emulator acceptance"
blocked "SAF selection callback: system picker was surfaced, but selected document was not returned through NiwayMigration.pickMigrationBundle"
fail "Six-scenario acceptance is incomplete; see BLOCKED entries above"
exit 1
