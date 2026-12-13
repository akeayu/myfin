# MYFIN Android acceptance and release gates

Status: candidate verification protocol; no physical-device acceptance or production release is claimed.

## Canonical CI path

The canonical workflow is `.github/workflows/android-app-shell.yml`. It must:
1. Check out the exact candidate commit (PR head SHA, push SHA, or explicitly supplied dispatch SHA), never the synthetic PR merge ref.
2. Assert `git rev-parse HEAD` equals the selected candidate SHA.
3. Build one native Android APK.
4. Preserve that APK and its SHA-256.
5. Verify required MYFIN application screens/contracts and reject demo/placeholder content.
6. Require KVM and hardware-accelerated Android emulation; do not silently fall back to TCG.
7. Remove any existing package, install the preserved APK as a clean install, and observe `MYFIN_FULL_APP_ACCEPTANCE:FIRST_INSTALL_PASS`.
8. Force-stop without clearing app data, relaunch the same package, and observe `MYFIN_FULL_APP_ACCEPTANCE:PROCESS_RESTART_PASS`.
9. Upload the tested APK, source SHA, APK SHA-256, both logcat captures and emulator diagnostics even when a test fails.

A successful run is valid only when the run's checked-out SHA, evidence's source SHA and APK SHA all match. The APK in the uploaded artifact is the exact APK copied before emulator installation and installed by the acceptance script. A workflow that fails KVM preflight or emulator boot is an infrastructure failure; it is not an application acceptance pass.

## Evidence fields

- Repository and branch.
- Exact candidate source SHA.
- Workflow run ID and URL.
- APK SHA-256.
- Android API/release and emulator build fingerprint.
- Clean install marker and its log.
- Process-restart marker and its log.
- Failure marker scan and crash log.
- Artifact ID, name and retention expiry.

## Physical-device validation — required after CI

Emulator success is not physical-device acceptance. The handset test must be completed by a person with the device in hand; this workflow cannot remotely inspect a user's phone.

Use the exact APK from the successful exact-SHA workflow artifact. Keep synthetic data only.

### Installation and core application checks

1. Record APK SHA-256 and compare it with the workflow evidence.
2. Install the APK on the target Android handset.
3. Launch MYFIN and verify login/registration gate renders without a crash.
4. Complete the CI-free app entry path only if a separately configured test API and synthetic test account are available; never enter real credentials or financial data into a build without an approved API.
5. Inspect Dashboard, Transactions, Accounts, Budgets, Reports, Settings, Profile, Organization, Subscriptions and About for layout overflow, clipped controls, unreadable text, broken navigation and keyboard/safe-area issues.
6. Where the test environment permits, create a synthetic account and income/expense/transfer records; confirm totals and reports update correctly.
7. Force-stop MYFIN from Android Settings or the app switcher, relaunch it, and confirm encrypted local data is still available.
8. Record handset manufacturer/model, Android version/build, date, APK SHA, and screenshots/logs for failures.

### Keystore and encrypted-storage checks

The separate protocol in [MYFIN physical-device verification](security/MYFIN-PHYSICAL-DEVICE-VERIFICATION.md) remains mandatory for Keystore security level, SQLCipher key lifecycle, rotation, backup/restore, sidecar inspection and plaintext sentinel scans. Do not infer StrongBox/TEE protection from emulator results.

## Release decision

- **CI acceptance PASS:** both markers observed on the same APK and exact source SHA, evidence artifact uploaded.
- **Physical-device PASS:** handset test record complete, process restart verified, and required Keystore/storage evidence reviewed.
- **Independent security review:** completed with findings dispositioned.
- **Production release:** production API, mail and billing integrations configured; production signing verified; release approval separately granted.

A missing gate remains OPEN. Do not describe a debug APK as a production release.
