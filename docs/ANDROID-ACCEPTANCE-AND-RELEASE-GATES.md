# MYFIN Android acceptance and release gates

Status: CI acceptance PASS on source SHA `5fb0b0caf0e964b444f062ffa58a37b3da83a541`; physical-device acceptance and production release are still open. See [the recorded run evidence](ANDROID-ACCEPTANCE-RESULT-49111792904.md).

## Canonical CI path

The canonical workflow is `.github/workflows/android-app-shell.yml`. It checks out the exact candidate SHA (PR head, push SHA or explicit dispatch input), asserts the checkout, builds one APK with the CI-only acceptance entrypoint, and installs that same APK on a KVM-backed Android emulator.

The APK is copied to the evidence directory before installation and the acceptance script compares the staged copy byte-for-byte with the APK installed by ADB. CI must observe both:
- `MYFIN_FULL_APP_ACCEPTANCE:FIRST_INSTALL_PASS`
- `MYFIN_FULL_APP_ACCEPTANCE:PROCESS_RESTART_PASS`

The process-restart phase force-stops the app without clearing its app data or uninstalling it. The artifact contains the exact APK, source SHA, APK SHA-256, both logcat captures, Android build properties and emulator diagnostics. Artifacts are uploaded even when the emulator path fails.

A KVM preflight failure or emulator boot failure is infrastructure failure, not an application acceptance pass. The workflow deliberately refuses a TCG fallback because the prior software-emulation path did not boot reliably.

## CI build limitation

The emulator APK uses `VITE_MYFIN_ACCEPTANCE=1`, which enters a synthetic local workspace and bypasses the normal authentication gate. It tests encrypted local finance persistence and process restart, not real API authentication. It is not a production distribution APK.

## Physical-device validation — required after CI

Emulator success is not physical-device acceptance. A person with the handset must install the exact artifact APK and complete the checklist in [MYFIN physical-device verification](security/MYFIN-PHYSICAL-DEVICE-VERIFICATION.md). Device hardware and Keystore security level cannot be inferred from emulator results.

## Release decision

- **CI acceptance PASS:** both markers observed from the same APK and exact source SHA; evidence artifact uploaded.
- **Physical-device PASS:** handset UI/local-finance checklist complete and process restart verified.
- **Storage security PASS:** SQLCipher/Keystore, key rotation, backup/restore, sidecar and plaintext-sentinel evidence complete.
- **Independent security review:** completed with findings dispositioned.
- **Production release:** production API, mail and billing integrations configured; production signing verified; release approval separately granted.

Any missing gate remains OPEN. Do not describe a debug APK as a production release.
