#!/usr/bin/env bash
set -euo pipefail

adb install artifacts/app-debug.apk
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
