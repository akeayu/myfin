# MYFIN Android physical-device verification protocol

Status: PENDING — CI emulator acceptance passed in [run 49111792904](../ANDROID-ACCEPTANCE-RESULT-49111792904.md); no handset evidence is recorded. This protocol is not satisfied by emulator results.

## Scope and safety

- Use `myfin-candidate.apk` from artifact `myfin-android-exact-sha-acceptance` (run `49111792904`) and verify SHA-256 `e8130341e012ae0ad13998f05e8c317574569ec66a33d044e621ae2930c1d775` before installation.
- The emulator-tested APK is built with the CI-only acceptance entrypoint. It opens the synthetic local finance workspace and bypasses normal authentication. Do not use real credentials or financial records.
- The APK is a debug candidate, not a production release or signed distribution build.
- Record handset model, Android version/API, build fingerprint, security patch level, test date, source SHA and APK SHA-256.
- Keep this full-app usability/lifecycle test separate from the SQLCipher/Keystore deep security checks below.

## Full application handset acceptance

1. Verify the APK SHA-256 matches `evidence/apk-sha256.txt` from the exact-SHA workflow artifact.
2. Install the APK on the physical Android handset and launch MYFIN.
3. Confirm the synthetic acceptance workspace opens without a crash. This CI acceptance build does not validate sign-in, registration, email verification or recovery screens.
4. Inspect Dashboard, Transactions, Accounts, Budgets, Reports, Settings, Personal Profile, Organization Profile, Subscriptions and About.
5. Check mobile layout, text readability, scrolling, safe-area insets, keyboard behavior, modal dismissal, bottom navigation and screen rotation if supported.
6. Create or inspect only synthetic local records: account, income, expense, transfer, budget and savings goal. Verify balances, totals and report categories update.
7. Force-stop the app without clearing storage, relaunch, and verify the acceptance records remain readable and no duplicate transactions are created.
8. Record screenshots and exact reproduction steps for every failure. Do not clear app data or uninstall until any needed test evidence has been captured.
9. If authentication/backend flows must be validated, use a separately built normal-auth APK with an approved test API and synthetic account; record its separate source SHA and APK SHA. Do not claim that the CI acceptance APK passed authentication.

## Required handset evidence

- Exact source commit SHA and APK SHA-256.
- Workflow run URL and artifact name.
- Device manufacturer/model, Android API/release, build fingerprint and security patch level.
- Test date and tester.
- Screen-by-screen result (PASS / FAIL / NOT RUN) for the list above.
- Process-restart result and screenshots/logs.
- Any crash, layout defect, permission prompt or performance issue.

## SQLCipher and Keystore security verification

The following checks are a separate security gate and must not be represented as complete by a basic UI/lifecycle test.

- `KEYSTORE_DIAGNOSTICS` JSON: `insideSecureHardware`, `securityLevel`, and `strongBoxBacked`. Do not infer hardware backing from the Android brand/model.
- `KEY_LOSS_FAIL_CLOSED` probe success.
- First-launch `ROTATION_PENDING`, followed after force-stop/restart by `BACKUP_READY`.
- Fresh-install `RESTORE_PASS` and `SIDECAR_PASS`.
- Old-key rejection and new-key SQLCipher integrity acceptance.
- Scan app-private database, WAL, SHM, rollback-journal, TEMP, cache, files and preferences for synthetic plaintext sentinels.

Do not clear app data or uninstall before extracting the encrypted backup. Run the dedicated storage checks only on the designated security-test build and never against real financial data.

## Acceptance

Physical-device full-app acceptance is PASS only when the exact candidate APK is verified on the actual handset, all applicable UI and local finance checks are recorded, process restart succeeds, and no unresolved critical app failure remains. Authentication/backend acceptance is a separate test on the normal-auth build. SQLCipher/Keystore security acceptance is a separate PASS only when the complete storage evidence set is captured, old-key rejection and new-key integrity checks pass, fresh-install recovery succeeds, and no plaintext sentinel is found.

Missing evidence is PARTIAL / NOT RUN. Neither protocol replaces an independent security review. No production release is authorized by a test pass alone.
