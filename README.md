# MYFIN

MYFIN is a standalone personal-finance application and backend. It is separate from ARNA/MASES, AEGIS ONE, AKI FILES, MaaleNex and South Omo.

**Current status:** development candidate. Exact-SHA Android emulator acceptance passed on `5fb0b0caf0e964b444f062ffa58a37b3da83a541` (run [49111792904](https://github.com/akeayu/myfin/actions/runs/49111792904)); physical handset validation and production gates remain open. This repository state is not a production release.

## Local verification

Requires Node.js 22 or later.

```sh
npm install
npm run check
npm run build:android-app
```

## Android candidate build and acceptance

The GitHub Actions workflow `.github/workflows/android-app-shell.yml` is the canonical candidate pipeline. It checks out and asserts one exact source SHA, builds one APK, verifies the complete app bundle, installs that same APK on a KVM-backed Android emulator, and tests a clean first install plus process restart.

Latest successful evidence: [MYFIN Android acceptance result](docs/ANDROID-ACCEPTANCE-RESULT-49111792904.md). The workflow artifact `myfin-android-exact-sha-acceptance` contains:
- The exact APK tested by the emulator.
- APK and source SHA-256 / commit evidence.
- First-install and process-restart logcat captures.
- Android build properties, emulator diagnostics and crash logs.

The emulator APK is built with `VITE_MYFIN_ACCEPTANCE=1`, which opens a synthetic local workspace and bypasses the normal authentication gate for CI lifecycle testing. It is a test-enabled debug candidate, not a production distribution APK. The acceptance script is `scripts/verify-android-full-app-acceptance.sh`. Never use real credentials or financial data in this build.

## Product modules

- Authentication: registration, sign-in, email verification, account recovery and session lifecycle.
- Profiles: personal and organization profiles, organization members and invitations.
- Finance: encrypted accounts, income, expenses, transfers, budgets, savings goals and reports.
- Subscriptions: Free, Personal Pro, Business Pro, Enterprise and optional IROKA catalog with server-derived entitlements.
- Settings, security and About.

## Protected storage and safety boundaries

- Preserve SQLCipher encrypted persistence and Android Keystore key/session handling. No plaintext fallback is permitted.
- Use synthetic records only in CI and development acceptance. Do not enter real financial data in an unapproved build.
- A passing emulator run does not establish hardware-backed Keystore behavior or replace physical-device verification.
- Production API hosting/secrets, verified mail and payment providers, billing lifecycle, cross-device finance synchronization, independent security review, production signing and release approval remain separate gates.
- Do not merge, deploy, enable live payments or distribute as a production release without separate authorization.

See [A3 implementation boundaries](docs/A3-IMPLEMENTATION-BOUNDARIES.md), [complete product contract](docs/architecture/MYFIN-A3-COMPLETE-PRODUCT-CONTRACT.md), and [Android acceptance and release gates](docs/ANDROID-ACCEPTANCE-AND-RELEASE-GATES.md).
