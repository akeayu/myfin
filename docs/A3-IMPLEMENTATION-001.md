# NIWAY A3 implementation record — encrypted package migration

**Baseline:** `0a41be230a61f8a137397828260838ba61395120`  
**Branch:** `integration/niway-a2-reconciliation`  
**Scope:** First implementation slice for the separate Android application identity and encrypted V1-to-V2 transfer.

## Safety boundary

- The legacy application remains `com.myfin.app`; its installed package, private sandbox, databases, credentials, and Keystore aliases must remain untouched.
- The NIWAY target identity is `com.niway.app`. A distinct package ID is a separate Android application and cannot read the old app's private data or Keystore namespace.
- V1 encrypted backup import remains in `src/security/encrypted-backup.ts`; it is not replaced or weakened.
- V2 transfer uses encrypted logical SQLite exports, per-database recovery envelopes, a passphrase-encrypted outer bundle, and an allowlisted non-secret owner metadata projection.
- Import must preflight every target database before staging; it never overwrites. It stages the entire set, validates SQLCipher and SQLite integrity plus schema/migration/count inventories, and promotes only after every database passes. Failure rolls back the staging transaction.
- Credentials, PIN/biometric enrollment, raw database keys, passwords, and Keystore-bound secrets are not migrated.

## Implemented in this slice

1. Added `src/security/niway-migration.ts` with V2 bundle serialization and validation:
   - magic `NIWAY-MIGRATION-BUNDLE`, version 2;
   - source `com.myfin.app`, target `com.niway.app`;
   - PBKDF2-HMAC-SHA256, 600,000 iterations; AES-256-GCM;
   - 16-byte salt, 12-byte nonce, authenticated header fields;
   - personal database `myfin_finance_v2` and all `myfin_business_<32-hex>` databases;
   - per-database schema version, migration IDs/checksums, table counts, encrypted `expData`, and recovery envelope;
   - owner metadata restricted to owner ID, display name, locale, calendar system/version, and creation timestamp.
2. Added `tests/niway-migration.test.ts` for multi-database round-trip, wrong passphrase, authenticated-header tampering, no-overwrite preflight, atomic rollback, unsupported format/invalid nonce, and mandatory personal database inventory.
3. Added `.github/workflows/niway-a3-migration-check.yml` to run typecheck and unit tests on the reconciliation branch and support exact-SHA manual validation.

## Not yet complete — required before package identity is switched for production builds

- Wire the source port to the legacy app's complete personal/business database inventory and Android Storage Access Framework export.
- Implement the target port with private on-device staging, durable crash-resumable journal, NIWAY-owned Keystore aliases, staged-key cleanup/promotion, and real SQLCipher verification.
- Add NIWAY first-launch import-before-database-creation UI and a migration completion/re-enrollment report.
- Add a legacy-app build path for the V2 exporter and a separate NIWAY package build path; update native plugin package namespaces and generated Android manifest/Gradle configuration.
- Run exact-SHA GitHub Actions, emulator import/restore/restart tests, APK package-ID verification, and signer checks.
- Keep physical-device validation out of the required gate.

**Status:** A3 implementation slice started; not release-ready. Do not merge to `main`, publish, or deploy under this record.
