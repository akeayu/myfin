# NIWAY — A1 Full-Tree Naming Inventory, A2 Reconciliation Decision, and A3 Migration Specification

**Record:** NIWAY-A1-A2-RECON-002  
**Status:** A1/A2 decision record; A3 implementation not started  
**Repository:** `akeayu/niway` (repository ID `1424345327`)  
**Prepared:** 2026-12-16  
**Scope:** Source-level naming inventory, branch-history reconciliation, Android application-ID migration, and encrypted user-data migration contract.

## 1. Governing decisions

- Product identity: **NIWAY (ንዋይ)**.
- Android application ID target: **`com.niway.app`**.
- Existing application ID: **`com.myfin.app`**. This is a distinct Android package identity, not an in-place package rename.
- Repository: existing repository **`akeayu/niway`**; preserve its Git history.
- Brand source of truth: `assets/brand/niway-mark.svg` and `assets/brand/niway-wordmark.svg`.
- Do not overwrite, discard, or silently re-key user data.
- Do not merge feature histories into `main`, publish a release, or deploy without separate authorization.
- PR #27 remains draft until the reconciliation candidate is reviewed and validated.

## 2. Exact source references inspected

| Reference | Exact SHA | Tracked files |
|---|---|---:|
| `main` | `b34ae18b64b9292f9b014b708e5123a68e4dcf5b` | 3 |
| `feat/niway-brand-android-spec-login-diagnostics` (branding/auth) | `7373e6be6c4e50d2f4288e73107eec26def154c2` | 137 |
| `feat/niway-production-signing-validation` (signing candidate / PR #27) | `4e29630f5d80f3d79e48d606d62ea63c2196f06b` | 136 |

Recursive Git trees were fetched at each exact SHA; all three responses reported `truncated=false`. The scan covered all **276 branch/file entries**, deduplicated to **152 distinct Git blob versions**, and searched the text content of each version for:
- `MYFIN`, `MyFin`, `myfin`, and `my-fin`;
- `com.myfin.app`;
- `VITE_MYFIN_`, `MYFIN_LOCAL_FIRST`, and `myfin_`;
- old `akeayu/myfin` / `akefadaka-git/myfin` repository references;
- `MYFIN-ENCRYPTED-BACKUP`.

The scan is exhaustive for the tracked text blobs in these three trees and these literal families. It is not a claim that every possible historical, generated, untracked, external, or differently-spelled identifier has been enumerated.

## 3. Naming scan findings and required treatment

### 3.1 Product-facing identity — migrate to NIWAY

Legacy product labels remain in README content, HTML title/description and settings UI, smoke-test pages, report labels, subscription text, workflow names, and user-facing documentation. Replace these with NIWAY / ንዋይ and the approved brand identity.

The signing candidate already has NIWAY in the Capacitor `appName` values, but both Capacitor configurations still use `com.myfin.app`. The signing validation script also still asserts `com.myfin.app`; its successful old-package APK therefore does not prove the requested package identity.

The obsolete `app/public/myfin-mark.svg` remains alongside the NIWAY master SVGs. Remove or replace it only after all references are identified and the canonical NIWAY assets are wired into every relevant app shell.

### 3.2 Android namespace, plugins, and generated package

The reviewed source includes Java declarations under `package com.myfin.app`, `Myfin*` plugin classes and registration identifiers, source filenames such as `MyfinKeyVaultPlugin.java`, and manifest-patching logic that targets the old Java package path. TypeScript bridge registration also uses old plugin names.

A3 must update the Android namespace/application ID, Java package declarations and paths, Capacitor plugin registration, manifest patcher, generated source paths, Gradle configuration, and all acceptance scripts as one coordinated change. Verify the final APK package using Android package metadata; a display label or Capacitor configuration alone is insufficient.

### 3.3 Persistent compatibility identifiers — preserve

The scan found legacy names in persistent or cryptographic contracts, including:
- SQLite database names `myfin_finance_v2`, `myfin_finance`, and `myfin_business_<32-hex>`;
- PostgreSQL table and schema identifiers beginning `myfin_`;
- migration filenames, migration IDs, and schema history;
- Android Keystore aliases and SharedPreferences keys beginning `myfin` / `myfin_`;
- the V1 encrypted-backup magic value `MYFIN-ENCRYPTED-BACKUP`;
- owner-vault and key-rotation compatibility code.

These are not merely visual brand strings. Preserve existing database names, migration identifiers/checksums, old key aliases, preference keys, and V1 backup magic as compatibility identifiers unless a separately tested migration explicitly proves a safe transition. Do not globally replace these strings.

### 3.4 Workflow, tests, diagnostics, and documentation

Legacy identifiers also occur in GitHub Actions workflow names and concurrency groups, environment variables, smoke markers, test fixtures, shell scripts, documentation, and historical repository links. Migrate active product-facing names and update assertions to the new package ID. Keep test-only package IDs deliberately isolated and documented. Historical evidence may retain its original product/repository identifiers when changing it would falsify the historical record.

Notable paths found by the scan include:
- `.github/workflows/myfin-v1-local-first.yml`;
- `.github/workflows/android-app-shell.yml`, `android-owner-vault-acceptance.yml`, `android-local-first-device-apk.yml`, and `niway-android-signing-validation.yml`;
- `app/main.ts`, `app/index.html`, `capacitor.config.ts`, `capacitor.app.config.ts`;
- `native/android/Myfin*Plugin.java`, `src/security/*`, `src/storage/*`, `src/platform/*`;
- `scripts/patch-android-manifest.mjs` and Android verification scripts;
- `tests/*`, architecture/product/security documentation, and the README.

## 4. A2 history reconciliation

### 4.1 Verified comparisons

- Branding/auth versus `main`: branding/auth is **967 commits ahead and 6 behind**; 137 changed files in the comparison.
- Signing candidate versus `main`: signing candidate is **952 commits ahead and 6 behind**; 136 changed files in the comparison.
- Signing candidate versus branding/auth: signing candidate contains **19 commits not in branding/auth** and is missing **34 commits from branding/auth**.
- The merge base between `main` and the signing candidate is `8a501ebf07bc4477dcad2c11bc1dc0981f0659e9`.
- The merge base between branding/auth and signing candidate is `173d281879d455ca3e07abda664765ce7c70f1ab`.
- `fix/niway-auth-diagnostics-mainline` compares identically to `main` and is a duplicate reference for this integration.
- `fix/niway-auth-diagnostics-perf-base` is divergent (939 ahead / 6 behind `main`) and is excluded from the primary integration unless a separate review identifies indispensable unique work.

### 4.2 Approved integration sequence

**Approved sequence (design decision only; no merge performed):**

1. Refresh and record the then-current `main` SHA. Create a new, clearly named reconciliation branch from that exact SHA.
2. Merge `feat/niway-brand-android-spec-login-diagnostics` first, preserving its complete history and auth/branding work.
3. Merge `feat/niway-production-signing-validation` second, preserving the signing branch's 19 unique commits and retaining PR #27 as the source reference.
4. Reconcile the six overlapping modified paths manually. The full 11-path comparison set is:
   - `.github/workflows/a3-check.yml`
   - `.github/workflows/android-owner-vault-acceptance.yml`
   - `.github/workflows/niway-android-signing-validation.yml`
   - `app/main.ts`
   - `assets/brand/niway-mark.svg`
   - `assets/brand/niway-wordmark.svg`
   - `capacitor.app.config.ts`
   - `capacitor.config.ts`
   - `docs/brand/NIWAY-BRAND-IDENTITY-AND-ANDROID-DESIGN-SPEC.md`
   - `package.json`
   - `scripts/verify-niway-release-apk.sh`
5. Explicitly inspect both versions of every overlapping path, plus the mainline-only six commits. Preserve auth diagnostics, exact-SHA verification, signing validation, and the NIWAY brand assets. Review workflow permissions, triggers, secrets usage, skipped jobs, artifact handling, and checked-out-SHA assertions.
6. Run the relevant free GitHub Actions checks on the resulting exact candidate SHA. Record commit SHA, workflow run IDs, checked-out SHA, job outcomes, artifact identity, and APK package identity.
7. Keep PR #27 draft and do not merge to `main` or publish until separately authorized.

Do not rewrite or squash the large histories merely to make the graph linear. The reconciliation branch is the integration workspace; `main` remains the protected baseline during A3 preparation.

## 5. Exact-SHA baseline rule

The three SHAs in section 2 are **source inputs**, not a reconciled A3 implementation SHA. The reconciled exact-SHA baseline does not exist until the approved merge sequence is actually performed on the reconciliation branch and its final tree is verified. A3 code changes must be based on that resulting SHA, not on the old signing APK SHA or either feature head alone.

The prior signing-validation evidence at `4e29630f5d80f3d79e48d606d62ea63c2196f06b` produced an APK signed with the configured certificate, but its package ID was `com.myfin.app`. It is not acceptance evidence for `com.niway.app`. A new exact-SHA build must assert `com.niway.app` in the APK itself.

## 6. Encrypted cross-package migration contract

### 6.1 Platform constraint

Android treats `com.myfin.app` and `com.niway.app` as separate applications with separate private sandboxes and Keystore namespaces. NIWAY must not assume it can read MYFIN's private database files, SharedPreferences, or Keystore entries directly. The old installation and its data must remain intact throughout migration.

### 6.2 Existing V1 backup compatibility

The inspected V1 encrypted backup contract uses:
- magic `MYFIN-ENCRYPTED-BACKUP`, version 1;
- PBKDF2-HMAC-SHA256 with 600,000 iterations;
- AES-256-GCM;
- 16-byte salt and 12-byte IV;
- a minimum recovery passphrase length of 12;
- database identifier, creation metadata, recovery envelope, and SQLite logical export.

The V1 format is single-database. NIWAY must retain a V1 reader. The existing service's full user-facing import picker and complete multi-database transfer path have not been verified as implemented.

### 6.3 NIWAY V2 bundle contract

Define a new versioned `NIWAY-MIGRATION-BUNDLE` format (version 2) with:
- source package ID `com.myfin.app` and target package ID `com.niway.app`;
- creation time and source build metadata;
- a manifest covering the personal database and every `myfin_business_<32-hex>` database;
- each database's original database name, schema version, migration identifiers/checksums, encrypted logical export, per-database recovery envelope, and integrity/count summary;
- only non-secret owner-profile metadata (for example owner ID, display name, locale, and creation time);
- authenticated outer metadata (AEAD additional authenticated data), AES-256-GCM, 16-byte salt, 12-byte nonce, and PBKDF2-HMAC-SHA256 with 600,000 iterations;
- no raw database keys or credentials in the bundle.

Keep original database names in the new app sandbox. Do not rename databases or rewrite migration history during package migration. Keep the V1 reader available for older backups.

### 6.4 Migration sequence

1. User unlocks the existing app and explicitly requests an encrypted export.
2. The old app exports every database and the manifest through Android Storage Access Framework (SAF) to a user-selected destination.
3. User installs NIWAY separately; the old app remains installed and unchanged.
4. NIWAY presents migration/import before creating or opening an empty production finance database.
5. User selects the bundle via SAF and enters the recovery passphrase.
6. NIWAY validates structure, version, manifest, passphrase, and authentication tags before committing database state.
7. Restore each database into private staged storage, using a new NIWAY-owned Keystore key and staged key envelope. Never copy an old app's non-portable Keystore credential as if it were usable by NIWAY.
8. Persist a durable migration journal. Resume safely after process death/restart; expose no partial import as an active workspace.
9. Verify every database, then atomically promote staged keys/database state and mark the migration complete.
10. Restore permitted non-secret owner metadata. Require owner credential/PIN/biometric re-enrollment and business-vault unlock reconfiguration.
11. Present a migration report with database names, counts, integrity results, and any failed item. Leave the old app/data untouched.

### 6.5 Failure and privacy invariants

- Never overwrite an existing target database.
- Never create an empty production database before the import decision.
- Never place plaintext database exports, raw keys, or credentials in shared storage or logs.
- Use SAF-selected URIs and private staging; do not request broad file permissions.
- Stage keys and promote them only after database integrity checks pass; clean up staged keys on failure.
- No silent key regeneration for an existing encrypted database.
- A failed database must not corrupt already staged databases or expose a partial workspace.
- Retries must be idempotent and must not duplicate financial records.
- Do not delete the old app, its data, or its keys.
- Disable/avoid automatic Android backup of sensitive database/key material unless a separately reviewed policy proves it safe.

## 7. A3 acceptance test contract

### A. Package and signing identity
- Built APK package ID is exactly `com.niway.app`; app label and launch experience identify NIWAY.
- Java package/namespace, Capacitor-generated sources, native plugin registrations, manifest and Gradle outputs are internally consistent.
- Old `com.myfin.app` remains independently installable with its existing data untouched.
- Verify signer certificate fingerprint and APK signature scheme. Reusing the existing signing certificate is permitted but does not make the new package the same app identity.

### B. Format and cryptography
- Import a valid V1 single-database backup and a valid V2 multi-database bundle.
- Reject wrong passphrase, altered ciphertext/tag, truncation, malformed structure, oversized inputs, unsupported versions, invalid salt/nonce/length, and manifest tampering before database promotion.
- Cancellation and app/process interruption leave the source and staged target recoverable.
- No plaintext or key material appears in logs, shared storage, or temporary files.

### C. Database and financial correctness
- SQLCipher opens every restored database using its recovered NIWAY key.
- `PRAGMA cipher_integrity_check` returns zero error rows.
- `PRAGMA integrity_check(1)` returns `ok`.
- Schema, migration IDs/checksums, table/index/trigger inventory, stable IDs, and record counts are preserved.
- Verify balances, debit/credit equality, transaction amounts/currencies/dates, budgets, savings/goals, outbox, receipts, and business-vault isolation against the source manifest.

### D. Failure, retry, and isolation
- Existing target DB is never overwritten.
- Partial imports remain hidden and resumable.
- Repeated import is idempotent; no duplicate rows.
- Failed restore leaves no inconsistent active key or orphaned promoted key.
- Invalid/unavailable Keystore state fails closed; no silent new key is generated.
- Failure of one business database does not damage the personal database or other staged business databases.
- Old app remains usable after failed and successful migration.

### E. Destination operation
- NIWAY starts offline and opens every successfully restored workspace.
- Owner credentials, PIN, and biometrics are re-enrolled; business unlock credentials are reconfigured.
- Data persists across app restart and new-package lock/unlock.
- Locale and Ethiopian/Gregorian calendar preferences are restored where present in the non-secret metadata.
- User can inspect a completion report and reconcile balances/counts.

**Validation environment:** GitHub Actions and emulator-based tests are acceptable. A physical-device test is not a required NIWAY gate.

## 8. A1/A2/A3 status

| Phase | Status | Result |
|---|---|---|
| A1 source inventory | Complete for the three exact tracked trees and listed literal families | 276 file entries / 152 distinct blob versions scanned |
| A2 history reconciliation | Decision approved | Merge order and 11-path review set documented |
| A2 migration contract | Defined | V1 compatibility and V2 multi-database contract specified |
| A3 implementation | Not started | Await reconciliation branch and exact resulting SHA |
| A4 exact-SHA validation | Not started | Requires A3 candidate and CI evidence |
| A5 merge/release/deployment | Not authorized | Separate approval required |

## 9. Immediate next action

Create a new reconciliation branch from the then-current `main` SHA and execute the approved merge sequence there, preserving both feature histories. Resolve the six modified paths and verify the final tree before beginning A3 implementation. Do not merge to `main`, publish, or deploy.


## 10. A2 integration execution result — 2026-12-16

**A2 integration sequence: executed on the dedicated reconciliation branch.** The source branches were not merged into `main`.

### 10.1 Branch and commit graph

- Reconciliation branch: `integration/niway-a2-reconciliation`.
- Branch creation base (then-current `main`): `a1a503b770979b916a3fb03be90eca81ece8236f`.
- Branding/auth merge commit: `ff50d91ee1ea5617f06ac1cfd869704cee9258f9`; parents are the base `a1a503b770979b916a3fb03be90eca81ece8236f` and branding/auth head `7373e6be6c4e50d2f4288e73107eec26def154c2`.
- Signing-history merge commit: `4b9494d1f8a97ffa8030894260fb67b2b788688b`; parents are the branding/auth integration commit `ff50d91ee1ea5617f06ac1cfd869704cee9258f9` and signing candidate `4e29630f5d80f3d79e48d606d62ea63c2196f06b`.
- Final reconciliation resolution commit: `656c49a75270f6c6c0a9dedfaf70a9ffab3cacd9` (parent `4b9494d1f8a97ffa8030894260fb67b2b788688b`).
- Final integration baseline / branch head after synchronizing the mainline A2 record: `0a41be230a61f8a137397828260838ba61395120`. This is the exact A3 implementation starting SHA; its source tree preserves the resolved code from `656c49a75270f6c6c0a9dedfaf70a9ffab3cacd9` and includes the updated A2 record.

Both source histories are ancestors of the final baseline. GitHub compare reports the final branch as ahead of each source branch with zero commits behind. The recursive final tree contains 140 tracked blobs and is not truncated.

### 10.2 Conflict and tree resolution decisions

The full tree comparison identified 15 divergent paths between the branding/auth and signing-candidate trees. This is broader than the 11-file list returned by the compare endpoint; three files present only on branding/auth were explicitly retained.

- Kept the latest `main` versions of `.github/workflows/a3-check.yml` and `.github/workflows/android-sqlcipher.yml` to retain the newer mainline CI checkout/trigger decisions.
- Kept the branding/auth version of `.github/workflows/android-owner-vault-acceptance.yml`, excluding the unrelated `fix/niway-auth-diagnostics-perf-base` trigger.
- Kept the branding/auth versions of `.github/workflows/android-local-first-device-apk.yml`, `app/index.html`, `scripts/patch-android-manifest.mjs`, and `tests/matrix-onboarding-ui-contract.test.ts`. These preserve the report-export workflow and its corresponding tests, as well as the safer existing Gradle failure handling.
- Kept branding/auth `app/main.ts`. It contains the owner-startup and PIN/biometric/password diagnostic stages while retaining the native CSV/XLSX/PDF report-export integration. The signing-candidate variant removed that export integration and was therefore not used for this path.
- Kept signing-candidate `capacitor.app.config.ts` and `capacitor.config.ts` for the NIWAY display identity and `www-app` web target. Both retain `com.myfin.app` intentionally until the separately specified cross-package migration is implemented and verified.
- Combined `package.json`: NIWAY package name and description from the signing candidate, with the required `exceljs`, `jspdf`, `jspdf-autotable`, and Argon2 dependencies retained from branding/auth.
- Restored branding/auth-only `native/android/MyfinReportExportPlugin.java`, `src/reports/export-builders.ts`, and `tests/report-export-builders.test.ts`; these were absent from the signing-candidate tree.
- Retained the signing-only `.github/workflows/niway-android-signing-validation.yml` and `scripts/verify-niway-release-apk.sh`, plus the shared NIWAY master assets and brand specification.

### 10.3 Verification and remaining gates

- Final branch head verified: `0a41be230a61f8a137397828260838ba61395120`.
- Final recursive tree: 140 blobs; `truncated=false`.
- `app/main.ts`: report-export integration and owner/auth diagnostic stages present.
- `package.json`: `name=niway`; export dependencies and Argon2 dependency present.
- Capacitor display identity: NIWAY; application ID deliberately remains `com.myfin.app` at this A2 baseline.
- Signing validation workflow and APK verifier are present and still assert the current old package ID. They must be updated during A3 when the target package is implemented.
- No GitHub Actions runs or status checks were returned for the final baseline SHA. Build, unit tests, emulator acceptance, signing, and exact-SHA validation are therefore **not yet proven**.
- PR #28 is closed as merged into the reconciliation branch with merge commit `ff50d91ee1ea5617f06ac1cfd869704cee9258f9`.
- PR #27 remains open and draft against `main`; it was not merged or retargeted.
- `main` was not moved by the integration operation. No release, publication, or deployment occurred.

### 10.4 Updated phase status

| Phase | Status |
|---|---|
| A1 source inventory and branch-specific naming scan | Complete |
| A2 branch reconciliation and encrypted migration contract | Complete |
| A3 implementation | Not started; baseline is `0a41be230a61f8a137397828260838ba61395120` |
| A4 exact-SHA validation | Pending A3 implementation |
| A5 merge to `main`, release, and deployment | Not authorized |

The A3 implementation must start from the exact baseline SHA `0a41be230a61f8a137397828260838ba61395120` above. Do not substitute either original feature-branch SHA or the earlier signed APK SHA.
