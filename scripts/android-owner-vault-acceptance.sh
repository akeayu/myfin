#!/usr/bin/env bash
set -euo pipefail
mkdir -p artifacts

# TCG emulators can report boot-complete before PackageManager is ready.
adb wait-for-device
boot_ready=0
for attempt in $(seq 1 90); do
  if [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = "1" ] &&
     adb shell cmd package list packages >/dev/null 2>&1; then
    boot_ready=1
    break
  fi
  sleep 2
done
if [ "$boot_ready" -ne 1 ]; then
  adb logcat -d
  echo "Android package service did not become ready after emulator boot."
  exit 1
fi

install_ok=0
for attempt in $(seq 1 5); do
  if adb install artifacts/app-debug.apk; then
    install_ok=1
    break
  fi
  echo "APK install attempt $attempt failed; waiting for PackageManager recovery."
  sleep 5
  adb wait-for-device
done
if [ "$install_ok" -ne 1 ]; then
  adb shell getprop
  adb logcat -d
  echo "APK installation failed after five attempts."
  exit 1
fi

adb shell pm clear com.myfin.app
adb logcat -c
adb shell monkey -p com.myfin.app 1

first_pass=0
for attempt in $(seq 1 90); do
  if adb logcat -d -s MYFIN_OWNER_ACCEPTANCE:I '*:S' | grep -q FIRST_INSTALL_WRONG_CREDENTIAL_AND_LOCK_PASS; then
    first_pass=1
    break
  fi
  if adb logcat -d -s MYFIN_OWNER_ACCEPTANCE:I '*:S' | grep -q FAIL; then
    adb logcat -d -s MYFIN_OWNER_ACCEPTANCE:I '*:S' | tee artifacts/owner-vault-first-install-failure.log
    adb logcat -d
    exit 1
  fi
  sleep 2
done

if [ "$first_pass" -ne 1 ]; then
  adb logcat -d -s MYFIN_OWNER_ACCEPTANCE:I '*:S' | tee artifacts/owner-vault-first-install-timeout.log
  adb logcat -d
  echo "First-install owner acceptance marker was not observed."
  exit 1
fi

# Preserve the first-install evidence before clearing Logcat for restart checks.
mkdir -p artifacts
adb logcat -d -s MYFIN_OWNER_ACCEPTANCE:I '*:S' | tee artifacts/owner-vault-first-install.log
grep -q PIN_WRONG_CREDENTIAL_REJECTED_AND_CORRECT_PIN_UNLOCK_PASS artifacts/owner-vault-first-install.log || {
  echo "PIN wrong-credential rejection and correct unlock evidence is missing."
  exit 1
}
grep -q BUSINESS_REGISTRATION_ISOLATED_LEDGER_PASS artifacts/owner-vault-first-install.log || {
  echo "Business registration and isolated-ledger acceptance evidence is missing."
  exit 1
}

adb shell am force-stop com.myfin.app
adb logcat -c
adb shell monkey -p com.myfin.app 1

restart_pass=0
for attempt in $(seq 1 60); do
  if adb logcat -d -s MYFIN_OWNER_ACCEPTANCE:I '*:S' | grep -q PROCESS_RESTART_LOCKED_AND_SQLCIPHER_REOPEN_PASS; then
    restart_pass=1
    break
  fi
  if adb logcat -d -s MYFIN_OWNER_ACCEPTANCE:I '*:S' | grep -q FAIL; then
    adb logcat -d -s MYFIN_OWNER_ACCEPTANCE:I '*:S' | tee artifacts/owner-vault-process-restart-failure.log
    adb logcat -d
    exit 1
  fi
  sleep 2
done

if [ "$restart_pass" -ne 1 ]; then
  adb logcat -d -s MYFIN_OWNER_ACCEPTANCE:I '*:S' | tee artifacts/owner-vault-process-restart-timeout.log
  adb logcat -d
  echo "Process-restart lock marker was not observed."
  exit 1
fi

adb logcat -d -s MYFIN_OWNER_ACCEPTANCE:I '*:S' | tee artifacts/owner-vault-process-restart.log
grep -q BUSINESS_PASSWORD_LOCKED_AFTER_OWNER_RESTART_PASS artifacts/owner-vault-process-restart.log || {
  echo "Business-specific password lock and restart evidence is missing."
  exit 1
}
