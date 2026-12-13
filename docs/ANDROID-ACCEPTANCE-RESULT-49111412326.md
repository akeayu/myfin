# MYFIN exact-SHA Android emulator acceptance result

Status: PASS — CI first-install and encrypted process-restart acceptance completed.

## Source and workflow identity

- Repository: `akeayu/myfin`
- Branch: `fix/a3-emulator-exact-sha-acceptance`
- Exact checked-out source SHA: `74286b40e7e539020ed9c1f33839ae6b36ec583f`
- Workflow run: [49111412326](https://github.com/akeayu/myfin/actions/runs/49111412326)
- Job ID: `151071811538`
- Run conclusion: `success`
- Checkout assertion: passed; checked-out HEAD matched the exact source SHA.
- KVM preflight: passed; emulator ran with hardware acceleration.

## Build and test results

- Node.js 22 and Java 21 setup: PASS.
- Dependency installation: PASS.
- Typecheck and unit suite: PASS.
- Full MYFIN app build with CI-only acceptance entrypoint: PASS.
- Native Android project generation and plugin registration: PASS.
- Single candidate APK assembly: PASS.
- APK content/contract and no-demo-placeholder verification: PASS.
- Clean first install and acceptance marker: PASS.
- Force-stop and process restart with encrypted database reopen: PASS.
- Failure marker: not present.

## Binary identity

- APK path in artifact: `myfin-candidate.apk`
- APK SHA-256: `60720ce9289b3983b6b4234add995b48c59a922827e3f543ec461089ec84112d`
- Artifact name: `myfin-android-exact-sha-acceptance`
- Artifact ID: `16674769917`
- Artifact ZIP SHA-256: `37ce3aba2bfe7937e22ade5c98eacb0bfad400c966a758979715e22f6c89e7b5`
- Artifact retention expiry: 2026-12-27.
- The acceptance script compared the staged APK with the built APK byte-for-byte before installing it. The same binary produced both acceptance markers.

## Emulator evidence

- Android release: 14.
- Android API: 34.
- Emulator build fingerprint: `Android/sdk_phone64_x86_64/emu64x:14/UE1A.230829.036.A1/11228894:userdebug/test-keys`.
- `MYFIN_FULL_APP_ACCEPTANCE:FIRST_INSTALL_PASS`: observed; 3 synthetic transactions and personal/business workspace account counts recorded.
- `MYFIN_FULL_APP_ACCEPTANCE:PROCESS_RESTART_PASS`: observed; 3 transactions verified, encrypted database reopened.
- Full logs: `first-install.log` and `process-restart.log` in the workflow artifact.

## Scope and remaining gates

This APK is built with `VITE_MYFIN_ACCEPTANCE=1`; it enters a synthetic local workspace and bypasses the normal authentication gate. It verifies local encrypted finance persistence and process restart, not real API authentication. It is a debug acceptance candidate, not a production distribution APK.

Physical handset validation remains NOT RUN and must be completed using the exact APK above. Device-specific Keystore security level, SQLCipher sidecar inspection, key rotation/recovery, independent security review, production signing, backend/mail/billing readiness and production release approval remain separate gates.

No merge or deployment is authorized by this test result.
