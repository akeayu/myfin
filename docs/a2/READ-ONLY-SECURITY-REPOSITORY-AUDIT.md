# MYFIN A2 Read-Only Repository Audit — Corrected Multi-Repository Source Reconciliation

**Audit ID:** A2-SEC-001 (corrected source scope)  
**Audit date:** 2026-12-12  
**Mode:** Read-only; no application code, branches, PRs, workflows or production systems modified.  
**Status:** Source-backed partial audit completed. Production identity/authentication and MYFIN↔IROKA runtime verification remain incomplete.

## 1. Correction to the initial audit

The first audit incorrectly treated `main` of `akeayu/myfin` as the only source and concluded that application source was absent. That conclusion was wrong because the known implementation branches and separate IROKA repository had not been inspected.

This corrected report supersedes that conclusion. The MYFIN candidate branch contains real TypeScript application/domain code, SQLite migrations, Android Keystore/SQLCipher integration, encrypted backup and key-rotation modules, outbox code and tests. The separate IROKA repository contains a Rust identity-verification and governed-authorization kernel, cryptographic credential verification, approval/security stores and append-only audit code.

The corrected audit distinguishes:
- source code present on a branch from code merged into `main`;
- an implemented interface/contract from a production adapter or deployed service;
- unit/integration test source from a passing exact-SHA CI run;
- IROKA's own identity/governance from MYFIN user identity and financial authorization.

## 2. Repository and exact-ref inventory

| Repository / ref | Exact SHA | Observed source state |
|---|---|---|
| `akeayu/myfin` `main` | `b34ae18b64b9292f9b014b708e5123a68e4dcf5b` | README + two workflows; no application source on this ref |
| `akeayu/myfin` `fix/a3-keystore-fail-closed-sidecar` (PR #2 head) | `d89d0db63a676114f7e532065bbb0673dfdb1014` | 44 tracked files; application, migrations, native Android bridge, security modules, tests and review records |
| `akeayu/myfin` `feat/a3-financial-calendar-offline-iroka-foundation` | `0a73e186ad2dec25d491a96031b5ddfde5705ff9` | 35 tracked files; finance/ledger/SQLite/offline/IROKA contract/security foundation |
| `akeayu/myfin` `feat/a3-android-finance-app-shell` | `5f86da2ebb42b3688f92d1fbcf290e2e752cc30f` | 49 tracked files; includes `app/` shell and Capacitor Android build paths |
| `akeayu/myfin` `feat/a3-encrypted-finance-accounts-transactions` | `cefefae12ff2b9cc90be9261fa8ea5414f7b1a7e` | 51 tracked files; adds `src/finance/finance-service.ts` to the financial foundation |
| `akeayu/myfin-encrypted-storage-poc` `poc/a3-2-android-build-skeleton` | `c8f61461750ea24487f38d62020d49a7a2a528f0` | 14 tracked files; Vue/Capacitor storage POC, including `src/storage/encryptedDatabase.ts` |
| `akefadaka-git/iroka` `main` | `911e4e0dd75d0f51d5f4200666064217c54f1793` | 72 tracked files; Rust kernel, cryptographic identity, policy/governance, security/audit stores, contracts and tests |

The inspected recursive Git trees returned `truncated=false`.

### PR #2 status at inspection

`akeayu/myfin` PR #2 is open, draft and unmerged:
- Head: `fix/a3-keystore-fail-closed-sidecar` @ `d89d0db63a676114f7e532065bbb0673dfdb1014`
- Base: `main`; PR metadata still records the historical base SHA `8a501ebf07bc4477dcad2c11bc1dc0981f0659e9`
- GitHub reported `mergeable=false` at inspection.
- PR body explicitly leaves physical-device verification, independent Android storage security review and user-facing document picker/export/import workflow incomplete.
- No merge or deployment was performed.

The branch is an implementation candidate, not proof that its code is in `main` or production.

## 3. Source-backed findings

### A2-SEC-001 — MYFIN application code exists on candidate branches but is not integrated into current main
**Severity:** High  
**Status:** Implemented on candidate refs; not merged to main  
**Evidence:** `src/domain/money.ts`, `src/calendar/ethiopian.ts`, `src/ledger/ledger.ts`, `src/ledger/posting-service.ts`, `src/storage/sqlite.ts`, `src/offline/sqlite-outbox.ts`, `migrations/001_finance_and_outbox.sql`, `native/android/MyfinKeyVaultPlugin.java`, `app/main.ts` (Android shell branch), `package.json`. Exact candidate refs are listed in §2.  
**Gap:** The current `main` SHA does not contain these application files. PR #2 is draft/open/unmerged and GitHub reported it non-mergeable. Multiple feature branches exist and must be reconciled in dependency order.  
**Risk:** A1 documents may be compared against one candidate while the deployable or integrated branch has different behavior. No candidate should be described as production baseline.  
**Required tests/evidence:** Establish exact branch/PR dependency graph; inspect current PR diffs and merge-base; resolve conflicts only in authorized branches; run exact-head checks for each candidate; do not merge based solely on source presence.

### A2-SEC-002 — MYFIN local identity/tenant membership and server account lifecycle are not implemented in the inspected candidate
**Severity:** Critical  
**Status:** Absent from inspected MYFIN candidate source; not established elsewhere  
**Evidence:** The 44-file PR #2 tree and 51-file financial feature tree contain no user/principal model, organization membership migration, login/registration/recovery routes, identity-provider configuration or account lifecycle service. The finance migration defines `entities` and financial records, not a human identity and tenant-membership model.  
**Gap:** The candidate has an `entity_id` ownership boundary for financial records, but no verified mapping from authenticated user → membership → tenant/workspace → entity.  
**Risk:** Cannot establish user authentication, account lifecycle, organization membership or isolation between principals. An entity ID is not equivalent to a tenant authorization boundary.  
**Required tests:** Identity lifecycle and identifier uniqueness; verified email/phone linking; user-to-tenant membership; tenant switching; cross-tenant negative access; service principal separation; account recovery and deactivation.

### A2-SEC-003 — MYFIN database is implemented as local SQLite; PostgreSQL/server tenant architecture remains unimplemented
**Severity:** Critical  
**Status:** Partial implementation; A1 architecture mismatch/open decision  
**Evidence:** `migrations/001_finance_and_outbox.sql` defines `entities`, `accounts`, `journal_entries`, `journal_lines` and `sync_outbox` in SQLite SQL. `src/storage/sqlite.ts` implements checksum-tracked migrations and SQLite repository behavior. `tests/sqlite-ledger-integrity.test.ts` uses Node's `node:sqlite` to exercise the real migration.  
**Gap:** No PostgreSQL schema, server database adapter, row-level security policy, server tenant context or MySQL compatibility implementation was found in these candidate trees. The schema's `entity_id` scoping does not by itself prove cross-user/tenant authorization.  
**Risk:** A1's PostgreSQL-primary modular backend target is not represented by this local SQLite implementation. Treating local entity scoping as server multi-tenancy would create a serious security design error.  
**Required tests:** SQLite migration/replay/checksum and ledger integrity tests; entity-boundary negative tests; concurrency and rollback tests; separately, PostgreSQL schema/RLS/tenant-context tests once the server backend exists; MySQL tests only if formally supported.

### A2-SEC-004 — MYFIN ledger invariants, posting and idempotency have meaningful implementation and tests
**Severity:** High  
**Status:** Implemented on candidate branch; exact-SHA CI status not established in this audit  
**Evidence:** `src/ledger/ledger.ts`, `src/ledger/posting-service.ts`, `migrations/001_finance_and_outbox.sql`. SQL triggers enforce balanced posting, matching entity ownership, reversal target constraints and immutability of posted entries/lines. Unique indexes include one reversal per posted entry. `tests/sqlite-ledger-integrity.test.ts` covers migration replay/checksum, unbalanced posting rejection and idempotent replay/conflict.  
**Gap:** The A2 close record `docs/architecture/MYFIN-A2-CLOSE-001.md` records then-open defects: application-level reversal account inversion/linkage and explicit signed 64-bit adapter boundary checks. It also records posting concurrency/idempotency requiring exact-SHA evidence.  
**Risk:** Ledger correctness cannot be accepted from schema alone; application service, SQLite adapter and transaction behavior must agree.  
**Required tests:** Exact-SHA full suite; account-level reversal inversion; duplicate reversal; same-key/different-payload conflict; rollback; signed 64-bit boundaries; concurrent same-key posting; verify database-level constraints under real SQLite.

### A2-SEC-005 — MYFIN IROKA integration is a contract/interface, not a production authenticated integration
**Severity:** Critical  
**Status:** Partial contract implementation; production transport and verifier absent  
**Evidence:** `src/integration/iroka-contract.ts` defines an IROKA principal, verifier interface, scope/expiry checks and proposal shape requiring owner approval. `tests/core.test.ts` tests the scope verifier contract. `docs/A3-IMPLEMENTATION-BOUNDARIES.md` explicitly says a concrete token signature verifier, issuer key rotation, consent workflow and production transport are not implemented. `docs/architecture/MYFIN-A2-CLOSE-001.md` states authenticated service interoperability is absent.  
**Gap:** The verifier is injected as an interface; no MYFIN-facing production transport, issuer trust provisioning, durable grants/consent, tenant-bound context adapter or complete proposal lifecycle integration is evidenced. A test double returning a principal does not verify a real signed IROKA token.  
**Risk:** IROKA scopes could be treated as trusted without production issuer validation or consent/revocation enforcement.  
**Required tests:** Real Ed25519/JWKS or agreed signed-token verification with issuer/audience/expiry/key status; grant and consent lifecycle; tenant/actor binding; prohibited scope denial; revocation during active requests/jobs; proposal expiry and execution-time MYFIN authorization; end-to-end contract tests across both repos.

### A2-SEC-006 — MYFIN Android Keystore, SQLCipher key lifecycle, backup and rotation code exists; release proof is incomplete
**Severity:** High  
**Status:** Implemented in candidate code; production gates intentionally remain open  
**Evidence:** `src/security/android-keystore.ts`, `src/security/key-rotation.ts`, `src/security/encrypted-backup.ts`, `src/storage/capacitor.ts`, `native/android/MyfinKeyVaultPlugin.java`, `src/security/production-gates.ts`. Key rotation is staged/reconciled and validates the new SQLite key; encrypted backup wraps a SQLite encrypted export in AES-GCM. The production gate evaluator requires evidence for Keystore lifecycle, DB encryption, WAL/journal/temp encryption, backup, recovery/rotation, physical-device verification and independent review.  
**Gap:** The code-level gate evaluator is not proof those gates have passed. The review package says independent review has not yet been performed; physical-device protocol remains a separate evidence requirement. PR #2 body records physical-device verification and independent review as outstanding.  
**Risk:** Emulator/unit success cannot establish real-device Keystore hardware backing, SQLCipher sidecar confidentiality, crash consistency, fresh-install recovery or restore correctness.  
**Required tests:** Android API/device matrix; wrong-key and Keystore alias-loss fail-closed; WAL/SHM/journal/temp sidecar inspection; abrupt termination during write/rotation/backup/restore; backup tamper/wrong-passphrase/truncation; fresh-install restore; hardware-backed key diagnostics; independent review with exact artifact hashes.

### A2-SEC-007 — MYFIN application authentication and server sessions are not present in the candidate source
**Severity:** Critical  
**Status:** Absent from inspected candidate; unverified elsewhere  
**Evidence:** The inspected MYFIN candidate file tree contains no login/authentication routes, password hashing service, OTP/MFA/OIDC flow, refresh-token/session model, session revocation endpoint or device trust service. Android Keystore code protects local encryption keys; it is not user authentication or server session management.  
**Gap:** A1 security requirements for credentials, MFA, OIDC, refresh rotation, replay detection, device sessions and recovery are not implemented in this candidate snapshot.  
**Risk:** Local encrypted storage may be mistaken for full account authentication and session security.  
**Required tests:** Password hash and minimum-length tests; account enumeration; OTP replay/expiry/rate limits; MFA; OIDC issuer/audience/signature/nonce/state validation; refresh rotation/replay; logout and remote session/device revocation; secure client token storage.

### A2-SEC-008 — IROKA has a real cryptographic identity-verification kernel, but production trust provisioning and revocation infrastructure remain incomplete
**Severity:** High  
**Status:** Implemented kernel with explicit production limitations  
**Evidence:** IROKA `crates/iroka-kernel/src/identity.rs` binds verified assertions to opaque principals. `identity_crypto.rs` implements Ed25519 signature, issuer/key trust, time, audience and revocation checks. `docs/architecture/G01-IDENTITY-CONTRACT.md` states that automated issuer discovery, OIDC integration, key issuance, hardware-backed private-key custody, production revocation storage, tenant trust administration and operational key distribution are not implemented. It identifies `NoRevocations` as test/development-only.  
**Gap:** IROKA identity is not MYFIN human account identity; its production trust-root and revocation operations are not fully provisioned. The verifier adapter remains part of the trusted computing base.  
**Risk:** Confusing IROKA agent identity with MYFIN user identity, or using test revocation adapters in production, would undermine the integration boundary.  
**Required tests:** Production trust-root ceremony; key lifecycle/rotation; authoritative revocation adapter and failure-closed behavior; exact audience/issuer/expiry/nonce validation; tenant trust administration; integration tests with MYFIN's verifier contract.

### A2-SEC-009 — IROKA governed authorization, approval and audit components exist, but are not MYFIN transaction authorization
**Severity:** High  
**Status:** Partial kernel implementation; production adapter and execution boundary remain separate  
**Evidence:** `crates/iroka-kernel/src/service.rs` implements an identity → policy → approval → audit decision pipeline and explicitly says it decides but never executes. `policy.rs` states that policy is in-memory and signing, approval and persistence are not implemented there. `governance.rs` defines an approval verifier contract. `security_store.rs` contains SQLite security state including approval receipts and revoked credentials/keys/approvals; its module comment limits the adapter to a single-node authority service. `GOVERNED-AUTHORIZATION-PIPELINE.md` requires a separate short-lived, scope-bound, revocable, single-use execution grant.  
**Gap:** IROKA's own governance pipeline is not a substitute for MYFIN's role, tenant, transaction limit and ledger authorization. Production deployment requires concrete trusted adapters, policy lifecycle and execution-grant service.  
**Risk:** A kernel ALLOW could be incorrectly interpreted as authority to execute a MYFIN financial mutation.  
**Required tests:** Unknown capability default-deny; approval scope/expiry/revocation; approver independence and separation of duties; single-use execution grant; replay and policy-version changes; adapter outage fail-closed; MYFIN reauthorization at proposal execution.

### A2-SEC-010 — IROKA append-only audit implementation exists; MYFIN audit coverage is not evidenced
**Severity:** High  
**Status:** IROKA partial implementation; MYFIN audit absent/unverified  
**Evidence:** IROKA `crates/iroka-kernel/src/audit_store.rs` implements an SQLite audit sink with append-only update/delete triggers and SHA-256 event chaining. IROKA `service.rs` escalates if audit persistence fails. MYFIN candidate migration has posted-ledger immutability triggers but no corresponding security audit event store, actor/delegation event schema or tamper-evident audit writer was found in the inspected tree.  
**Gap:** IROKA audit chain and MYFIN financial/security audit are distinct domains; no shared correlation or end-to-end MYFIN↔IROKA audit propagation was demonstrated.  
**Risk:** Financial actions, consent, delegated access, IROKA proposals and MYFIN approvals may not be reconstructable as one attributable lifecycle.  
**Required tests:** IROKA chain verification/tamper tests; audit sink failure escalates; MYFIN actor/tenant/resource event completeness; no secret leakage; privileged audit-read logging; correlation IDs across IROKA proposal and MYFIN approval/posting; retention and integrity verification.

### A2-SEC-011 — IROKA tenant-aware API contract is specified, but MYFIN tenant enforcement integration is not demonstrated
**Severity:** Critical  
**Status:** Contract specified; integration unverified  
**Evidence:** IROKA `docs/architecture/A2-API-DATA-AND-EVENT-CONTRACTS.md` requires every tenant-scoped request to be authorized before access, indexing, rendering, export or retrieval; actor is set by authentication middleware and never caller-asserted; tenant ID is not trusted solely from the request body. The MYFIN candidate uses local `entity_id` ownership and does not include a server tenant/membership adapter.  
**Gap:** No verified end-to-end mapping exists in the inspected source from MYFIN user/membership/tenant context into IROKA request context and back to MYFIN financial entity authorization.  
**Risk:** Cross-tenant retrieval or proposal execution if the systems rely on caller-supplied tenant IDs or mismatched identity namespaces.  
**Required tests:** Cross-repo tenant substitution; authenticated actor binding; entity/tenant mapping; retrieval/export/job isolation; revoke membership during active IROKA work; MYFIN reauthorization before every consequential operation.

### A2-SEC-012 — Candidate CI and test sources exist, but exact-SHA acceptance is not established by this audit
**Severity:** High  
**Status:** Test source present; execution evidence not collected in this correction  
**Evidence:** MYFIN candidate has `tests/core.test.ts`, `tests/sqlite-ledger-integrity.test.ts`, `tests/key-rotation.test.ts`, `tests/encrypted-backup.test.ts`, `tests/capacitor-adapter.test.ts` and workflows `.github/workflows/a3-check.yml`, `.github/workflows/android-sqlcipher.yml`. IROKA main has Rust unit/integration tests including `crates/iroka-kernel/tests/authorization_contract.rs` and a Rust CI workflow.  
**Gap:** Test files do not prove that tests passed on the exact audited heads. The A2 correction did not poll all candidate workflow runs or inspect complete logs/artifacts. MYFIN PR #2 is still draft and non-mergeable at inspection.  
**Risk:** Treating test source, earlier SHA runs or generic build success as current security acceptance.  
**Required tests/evidence:** Fetch workflow runs for exact MYFIN head `d89d0db...` and IROKA head `911e4e0...`; inspect all jobs, skipped steps, logs and artifacts; rerun on changed SHAs; separately execute missing identity/session/tenant/integration tests. Do not merge on the basis of this report.

## 4. Domain coverage matrix

| Domain | MYFIN candidate | IROKA main | Overall disposition |
|---|---|---|---|
| User identity/account lifecycle | Not found | Agent/credential identity kernel | MYFIN user identity gap |
| Database | SQLite local finance schema | SQLite security/audit stores | PostgreSQL/server tenancy not evidenced |
| Authentication | No user login/session auth | Ed25519 credential verification kernel | Distinct identity domains; bridge incomplete |
| Authorization | IROKA scope contract only | Governed policy/approval pipeline | MYFIN server RBAC/ABAC absent |
| IROKA integration | Verifier interface and proposal contract | Kernel identity/governance exists | Production transport/trust/consent bridge absent |
| Sessions/devices | Android Keystore for local key custody | Credential/key revocation, not MYFIN sessions | MYFIN session/device service gap |
| Audit | Ledger immutability constraints | Append-only SHA-256 chain | MYFIN security audit and cross-system correlation gap |
| Encryption | SQLCipher/Keystore/backup/rotation code | Cryptographic credential verification and protected stores | MYFIN device/recovery proof incomplete |
| CI/tests | Candidate workflows and tests | Rust tests/workflow | Exact-SHA evidence still required |

## 5. A1 security acceptance test disposition

The 27 A1 tests remain requirements. Existing tests cover only parts of ledger, SQLite, IROKA contract, key rotation, backup and IROKA kernel behavior. No evidence in this correction establishes all 27 passing.

| A1 test area | Existing evidence | Remaining gap |
|---|---|---|
| Password, account enumeration, OTP, MFA, OIDC | No MYFIN implementation/tests found | Entire user-authentication suite |
| Session, refresh replay, device revoke | No MYFIN session implementation found | Entire session suite |
| Tenant isolation, query/export/cache/job, delegation, SoD | IROKA contract and local entity ledger tests | MYFIN server tenant and authorization enforcement |
| IROKA scopes, revocation, prompt/tool injection | MYFIN verifier interface tests; IROKA crypto and revocation abstractions | Production trust/consent/transport and cross-repo tests |
| Encryption/key rotation | MYFIN code and unit/integration test sources | Exact-SHA runs, real-device, sidecars, crash/fresh-install and independent review |
| Audit integrity/logging | IROKA audit implementation | MYFIN audit and cross-system correlation |
| Export/deletion/legal hold/backup/support/outage/incident | Encrypted backup primitives and Android protocols | Full lifecycle/privacy/support implementation and tests |

## 6. Required next execution sequence

### P0 — Reconcile the candidate branch stack
1. Inspect all open MYFIN PRs and candidate branch dependencies against current `main`.
2. Reconcile the latest financial calendar, account/transaction, Android shell and Keystore sidecar branches without force-push or branch deletion.
3. Preserve the existing Android APK as regression baseline.
4. Obtain exact-SHA workflow status and complete logs before any A4 acceptance.

### P0 — Close MYFIN identity, tenancy and authorization architecture
1. Implement/identify authoritative MYFIN user identity and account lifecycle.
2. Define user → membership → tenant/workspace → entity mapping.
3. Implement server-side RBAC/ABAC and transaction authorization, not merely local entity scoping.
4. Define session/refresh/device trust and recovery.
5. Add a MYFIN security audit event store with immutable/tamper-evident evidence.

### P0 — Complete the MYFIN↔IROKA trust boundary
1. Bind the IROKA cryptographic verifier and issuer/key lifecycle to MYFIN's token contract.
2. Establish consent/grant persistence, scopes, tenant and actor binding, expiry and revocation.
3. Keep IROKA decision/approval separate from MYFIN financial execution authority.
4. Reauthorize every proposal at MYFIN execution time.
5. Add cross-repository contract, revocation, replay, tenant-isolation and audit-correlation tests.

### P1 — Close Android storage evidence
Complete exact-head workflow runs, sidecar inspection, real-device verification, backup/recovery fault injection and independent security review.

## 7. Final disposition

**Repository inspection:** Corrected and completed for the known MYFIN implementation branches, supporting encrypted-storage POC and IROKA main ref listed above.  
**MYFIN implementation:** Partial A3 foundation exists on unmerged candidate branches.  
**MYFIN identity/authentication/session:** Not present in inspected candidate source; unresolved.  
**MYFIN server tenancy/authorization:** Not present as a server implementation; local SQLite entity ownership only.  
**IROKA identity/governance/audit:** Substantive kernel implementation exists, with documented production adapter/trust/revocation limits.  
**MYFIN↔IROKA production integration:** Not demonstrated; contract groundwork only.  
**Exact-SHA CI acceptance:** Not established by this correction.  
**A1 freeze:** Not recommended until A1 findings and the identity/tenant/authorization architecture are resolved.  
**Merge/deployment:** Not authorized; PR #2 remains draft/open/unmerged and non-mergeable at inspection.

This report supersedes the earlier incorrect statement that no MYFIN application source existed in the inspected project ecosystem. It must be followed by exact-SHA workflow evidence and, where additional implementation repositories/branches are in scope, source reconciliation before any production security conclusion.
