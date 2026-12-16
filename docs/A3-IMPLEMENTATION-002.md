# NIWAY A3 implementation — SAF transfer and resumable import

**Implementation base:** `0a41be230a61f8a137397828260838ba61395120`  
**Previous A3 core:** `1e504e35a9a0527c253073c2b738c7a557132f2d`  
**Branch:** `integration/niway-a2-reconciliation`

## Implemented in this slice

### Android Storage Access Framework bridge

`native/android/MyfinMigrationPlugin.java` exposes a Capacitor plugin named `NiwayMigration`:

- `ACTION_OPEN_DOCUMENT` selects an encrypted migration bundle and copies it into app-private storage.
- The bundle is read through bounded 192 KiB Base64 chunks; the bridge checks offsets, EOF, size, and continuity.
- Export uses a private, fsynced chunk-staging file and `ACTION_CREATE_DOCUMENT`; the destination copy is byte-count verified.
- Cancellation preserves the private staged export for retry. The old MYFIN app is not uninstalled, overwritten, or modified by NIWAY import.
- The Android plugin is registered by `scripts/patch-android-manifest.mjs`. Plugin package declarations and paths now follow the generated Gradle namespace, allowing a separate `com.niway.app` candidate without changing the production Capacitor config.

### Durable multi-database journal

The native plugin stores `files/niway-migration/journal.json` using fsynced temporary-file writes and atomic rename. It tracks:

- bundle ID and complete personal/business database inventory;
- `IMPORTING`, per-database verified checkpoints, `PROMOTED`, `ROLLED_BACK`, and `SKIPPED` states;
- the non-secret owner metadata required for post-import owner re-enrollment.

A process interruption does not automatically delete partially imported data. On resume, the same authenticated bundle can be selected again. If a database recorded as promoted is later missing, startup blocks normal boot and requires the same authenticated bundle to repair the missing database; it never silently creates an empty replacement. A database that exists but missed its final checkpoint is re-opened and checked against the authenticated schema version, migration checksums, table counts, SQLCipher page integrity, and SQLite integrity before it is marked verified. An explicit abort removes only the staged NIWAY databases and their staged wrapped key; it cannot touch the old app sandbox.

### V1 compatibility and V2 migration

- The first-run gate accepts existing `MYFIN-ENCRYPTED-BACKUP` V1 files for the personal database. The legacy 600,000-iteration PBKDF2/AES-GCM reader is retained and its restore is wrapped in the same durable NIWAY staging journal and integrity checks.
- V1 is single-database only; it cannot restore business ledgers. The UI directs users to use a V2 bundle for the complete personal-plus-business migration.
- V2 remains the preferred path and includes every registered business database, its migration/checksum inventory, table counts, and non-secret owner metadata.

### Startup and owner/business re-enrollment

- The first-run migration gate runs before the normal local finance database boot path. The user must import or explicitly choose a fresh workspace.
- Import restores the shared database-key relationship through the target app's own Android Keystore wrapping alias; it does not transfer the old app's Keystore alias, credentials, PIN, or biometric enrollment.
- The new owner must enroll fresh credentials. After that authenticated enrollment, the imported business registry's owner reference is reconciled to the new owner ID.
- Business unlock verifiers and Keystore pepper are not portable. On first opening each restored business, its saved password policy is re-enrolled under NIWAY's own Keystore protection; business-specific mode requires the user to provide a new password.

## Package-ID safeguard

- Production `capacitor.config.ts` and `capacitor.app.config.ts` remain `com.myfin.app`.
- `capacitor.niway.config.ts` is a separate candidate config used only by the Android acceptance workflow to build `com.niway.app`.
- The old application ID is not changed until the separate NIWAY candidate passes the Android acceptance gate. No release, merge to `main`, or deployment is part of this change.

## Validation still required

1. Run TypeScript typecheck and the full unit suite at the exact commit.
2. Build the candidate APK using the separate `com.niway.app` config and verify the package ID.
3. Run the Android emulator workflow to verify plugin registration, durable journal transitions, and persistence across process restart.
4. Exercise the actual SAF picker export/import round-trip and a representative multi-database encrypted fixture on the emulator.
5. Exercise interruption/restart during database import, owner re-enrollment, business-password re-enrollment, and integrity-failure rollback.
6. Verify signed APK package ID and signing certificate before any production identity change.

**Current state:** Native bridge, staging journal, adapter, startup gate, and business re-enrollment path implemented in source. Emulator and full SAF/database acceptance are pending. Production package ID remains unchanged.
