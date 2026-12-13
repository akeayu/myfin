# Android acceptance and release gates

## Exact-SHA workflow

Workflow: `.github/workflows/android-app-shell.yml`

The workflow checks out the requested source SHA (not a PR merge ref), asserts `git rev-parse HEAD`, typechecks and runs the unit suite, builds the CI acceptance APK, verifies the package contract, checks KVM, runs first-install and process-restart acceptance against the exact staged APK, then builds separate normal-auth and empty-data preview APKs.

## Package separation

- `com.myfin.app` — normal authentication, database `myfin_finance_v2`, no acceptance bypass.
- `com.myfin.app.preview` — preview-only auth bypass, database `myfin_finance_preview`, no synthetic transactions. This is the recommended package for physical UI review.
- `com.myfin.app.acceptance` — CI-only bypass and synthetic fixtures, database `myfin_finance_acceptance`. Never use for real records.

The legacy `myfin_finance` database is left untouched and is not loaded by the current normal app. It must not be deleted or migrated until any prior local data is reviewed.

## Emulator acceptance evidence

The CI acceptance test must prove:
1. KVM is available; no TCG fallback.
2. The exact APK is installed, and its SHA-256 matches the staged artifact.
3. First-install marker is observed.
4. Process-restart marker is observed after force-stop/reopen.
5. Encrypted database reopening is confirmed.
6. Failure marker is absent; crash logcat and ADB device diagnostics are uploaded.
7. Normal-auth and empty-data preview APKs are separately built and packaged.

The acceptance APK's three synthetic transactions are expected test fixtures, not production seed data. The preview APK has no transactions and only creates the default zero-balance chart of accounts.

## Production release gates

- Configure and verify `VITE_MYFIN_API_BASE_URL` with the real HTTPS MYFIN API endpoint. It is empty in the current CI environment; auth flows cannot be live-tested until set.
- Verify email delivery for registration, verification and account recovery.
- Configure real subscription prices and billing provider before enabling checkout.
- Complete independent SQLCipher/Android Keystore review, including key-loss, rotation and recovery behavior.
- Complete physical-device validation on a supported handset.
- Produce and verify a production-signed release artifact.
- Obtain explicit release/merge approval.

**Current status: emulator acceptance is a CI gate, not production release approval. No merge or deployment has been performed.**
