# MYFIN A3 implementation boundaries

Status: active development candidate; the current product branch extends beyond the original A3 domain-only baseline. This document records implemented scope and remaining verification gates; it does not declare production readiness.

## Implemented product and platform scope

- Android application entry flow: sign-in, registration, email verification and account recovery contracts.
- Personal and organization profiles, organization member listing and invitations.
- Subscription catalog and server-derived entitlements for Free, Personal Pro, Business Pro, Enterprise and optional IROKA.
- Financial workspace UI: dashboard, accounts, income, expenses, transfers, budgets, savings goals and reports.
- Integer-minor-unit money arithmetic and ledger-derived balances/report summaries.
- SQLCipher-backed local persistence and Android Keystore integration remain protected dependencies; plaintext fallback is prohibited.
- PostgreSQL-backed identity, organization, session, subscription and entitlement adapters are part of the development candidate.
- CI-only full-app acceptance entrypoint exercises clean first install, encrypted data persistence and process restart using synthetic records.

## Verification still required

- Canonical exact-SHA Android package/emulator workflow: PASS on SHA `5fb0b0caf0e964b444f062ffa58a37b3da83a541` (run `49111792904`); both lifecycle markers were observed from the exact uploaded APK. The latest workflow/script revision also passed on the same SHA.
- Physical Android handset acceptance remains OPEN, including UI behavior, process restart and device-specific Keystore diagnostics.
- SQLCipher WAL/journal/TEMP sidecar inspection, key-loss fail-closed, rotation, encrypted backup and fresh-install recovery evidence.
- Independent security review and remediation of any findings.
- Production API hosting/secrets, verified SMTP delivery, payment provider/webhooks, approved prices and billing lifecycle.
- Cross-device finance synchronization, server-side finance command receipts and operational recovery validation.
- Production signing, release provenance and a separately authorized release process.

## CI acceptance limits

The CI acceptance APK is deliberately built with `VITE_MYFIN_ACCEPTANCE=1`. It opens the synthetic local acceptance workspace and bypasses the normal sign-in gate so the emulator can test encrypted finance persistence without production API credentials. It is a test-enabled debug candidate, not a production distribution build. Do not use real credentials or financial records.

The normal app build without this flag retains the regular authentication flow. Physical UI review of the acceptance APK must not be reported as authentication/backend acceptance.

## Safety and governance

Synthetic data only. No production credentials, cloud sync or real financial data in acceptance tests.

No merge, production signing, release, deployment, live payment activation, production data intake or A4/A5 closure without the required evidence and separate authorization.
