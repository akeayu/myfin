# MYFIN v1.0 — A3.2 Android Local Owner Security Design

Status: implementation contract for A3.2; not a claim that local owner authentication is implemented.

## Objective
Replace the mandatory remote-account gate with a local owner enrollment and unlock flow while preserving the existing Android SQLCipher and Android Keystore guarantees. The owner credential is a local authorization factor. It is never a server password, is never synchronized, and is never stored in plaintext.

## Security boundary
The native Android boundary is authoritative. A JavaScript-only gate is insufficient because renderer code can be modified or invoked independently of the visible login form.

The local owner state machine and database-key lifecycle must be coupled:
- First installation: no owner record exists; only enrollment and recovery setup are available.
- Enrolled + locked: only unlock, recovery, and non-sensitive help are available.
- Enrolled + unlocked: the application may request its database key and open the encrypted finance database.
- Background, explicit lock, inactivity timeout, and process restart: transition to locked.
- Invalid credential: remain locked; never clear owner metadata or generate a replacement database key.
- Missing Keystore alias, invalid wrapped key, SQLCipher verification failure, or inconsistent owner metadata: fail closed and preserve all existing database artifacts.

The native key-vault plugin must refuse getOrCreateDatabaseKey while a local owner session is locked. Unlock state must be held in process memory, not a durable boolean preference. Process death therefore locks the application automatically.

## Credential handling
- Derive a credential verifier using PBKDF2-HMAC-SHA256 with a fresh 16-byte random salt and the existing 600,000-iteration policy.
- Use a constant-time comparison for verifier checks.
- Persist only the salt, derived verifier, owner identifier, display name, locale, and creation timestamp in app-private storage.
- Never persist the raw unlock credential or derived verifier input.
- Validate input lengths and locale values natively as well as in TypeScript.
- Add bounded failed-attempt throttling and generic unlock errors that do not reveal whether an owner record is partially present.
- Do not use the unlock credential directly as the SQLCipher key. The existing Android Keystore-wrapped random database key remains the SQLCipher key.
- Recovery must be an explicit, user-mediated flow using the existing encrypted recovery envelope. It must not silently reset the owner, replace a lost Keystore key, or overwrite an existing database.

The credential is a local app access gate; Android device lock and Keystore hardware protections remain important. Do not describe it as protection against a fully compromised/rooted device.

## Native integration contract
Add a dedicated Capacitor plugin for local owner operations: hasOwner(), enroll(displayName, locale, credential), unlock(credential), lock(reason), currentSession().
The plugin returns only the owner profile and session state. It never returns database-key bytes or credential verifier material.
The plugin must expose a process-memory isUnlocked() check callable by MyfinKeyVaultPlugin. The key-vault's getOrCreateDatabaseKey operation must require this state for normal local-first builds.
The native plugin source must be copied and registered by scripts/patch-android-manifest.mjs, with idempotent registration and generated MainActivity validation. Do not duplicate plugin registration or make the patcher non-idempotent.

## Compatibility and migration
Existing Android smoke and remote-auth acceptance paths currently open the SQLCipher database without a local owner. Do not silently break or weaken these established test paths.
Before enforcing the owner gate, add an explicit build-time runtime mode:
- local-first: owner enrollment/unlock is mandatory and native key access is gated.
- legacy-remote-acceptance: retained only for existing migration/compatibility acceptance while the local-first path is brought online; it must not be used by the v1.0 release artifact.
- acceptance: isolated synthetic CI database only; never packaged as a release.
The release build must assert local-first and reject acceptance flags, remote API requirements, and missing owner-vault registration. Do not rely on an environment variable that can be changed by a renderer at runtime to bypass native authorization.
Existing databases must be opened in place after successful owner enrollment/unlock. No destructive reset, rename, plaintext fallback, or automatic re-key is permitted. The migration from remote identity to local owner must preserve the existing finance database and offer a deliberate owner-enrollment handoff.

## App startup integration
1. Resolve trusted native platform and build mode.
2. Initialize the native owner-vault bridge.
3. If no owner exists, show local owner enrollment and recovery setup.
4. If locked, show local unlock; do not instantiate FinanceService or request the database key.
5. On unlock, obtain a short-lived in-memory session.
6. Open the existing encrypted database through CapacitorSqliteDatabase and AndroidKeystoreSecretProvider.
7. Apply immutable migrations, initialize FinanceService and BudgetService, and render the workspace.
8. On app background, explicit lock, timeout, or process restart, close database connections where feasible, clear in-memory finance state, and lock the native owner vault.
The HTTP API client, email verification, registration, and remote recovery must not be imported or initialized on the local-first path. They may remain isolated in a compatibility module, but local v1.0 startup must not require VITE_MYFIN_API_BASE_URL.

## Required acceptance evidence
Unit tests:
- first install reports no owner;
- successful enrollment persists only derived verifier material;
- duplicate enrollment is rejected without overwriting owner metadata;
- correct credential unlocks;
- wrong credential does not unlock and increments throttling;
- corrupted or partial owner metadata fails closed;
- explicit lock clears process session;
- process restart begins locked;
- local owner state is required before native database-key retrieval;
- invalid locale, empty display name, and weak credential are rejected;
- no plaintext credential appears in persisted preferences or logs.

Android native/emulator tests:
- fresh install -> enrollment -> encrypted DB creation;
- force-stop/relaunch -> unlock required;
- wrong credential -> no database key access;
- successful unlock -> existing SQLCipher database opens and integrity checks pass;
- lock/background -> subsequent database-key access refused;
- Keystore alias loss and missing wrapped key retain existing fail-closed behavior;
- encrypted backup restore remains user-mediated and does not overwrite a live database.

Release workflow:
- build exact target SHA;
- assert checked-out SHA;
- run TypeScript tests and Android native unit tests;
- assemble release APK;
- inspect APK package ID, manifest, permissions, bundled runtime mode, and absence of acceptance flags;
- install on a clean emulator, complete owner enrollment, record a transaction, force-stop, relaunch, unlock, and verify persistence;
- publish APK plus SHA-256 and test evidence as artifacts.

## Current blockers
- The current startAuthentication() still requires Android native plus VITE_MYFIN_API_BASE_URL.
- The current boot() rejects non-Android platforms and opens SQLCipher immediately after the remote auth gate.
- MyfinKeyVaultPlugin.getOrCreateDatabaseKey does not yet require local owner unlock.
- Existing smoke/acceptance workflows assume key access without a local owner.
- No Windows owner-vault or DPAPI/SQLCipher adapter exists.

## Exit criteria
A3.2 is complete only when the native gate, startup state machine, UI enrollment/unlock, migration handoff, unit tests, emulator lifecycle tests, and release-mode assertions all pass on one exact source SHA. A green web-bundle build alone does not satisfy this gate.