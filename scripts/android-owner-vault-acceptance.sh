#!/usr/bin/env bash
set -euo pipefail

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
    adb logcat -d
    exit 1
  fi
  sleep 2
done

if [ "$first_pass" -ne 1 ]; then
  adb logcat -d
  echo "First-install owner acceptance marker was not observed."
  exit 1
fi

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
    adb logcat -d
    exit 1
  fi
  sleep 2
done

if [ "$restart_pass" -ne 1 ]; then
  adb logcat -d
  echo "Process-restart lock marker was not observed."
  exit 1
fi

adb logcat -d -s MYFIN_OWNER_ACCEPTANCE:I '*:S'
