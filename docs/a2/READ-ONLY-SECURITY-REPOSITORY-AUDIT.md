# MYFIN A2 Read-Only Repository Audit — Identity, Data, Authentication, Authorization, IROKA, Sessions and Audit

**Audit ID:** A2-SEC-001  
**Repository:** `akeayu/myfin`  
**Audit date:** 2026-12-12  
**Specification branch inspected:** `docs/a1-master-blueprint-v0.1`  
**Specification HEAD:** `dac395a63b092b6a3c0dbcd32cff9b38efecd41c`  
**Current main HEAD:** `b34ae18b64b9292f9b014b708e5123a68e4dcf5b`  
**Mode:** Read-only; no application source or configuration modified  
**Status:** Repository-level audit completed; implementation verification blocked by absence of application source in the inspected repository snapshot.

## 1. Executive summary

The inspected Git trees contain no application source, backend package manifest, migration files, database schema, identity/authentication implementation, authorization policies, IROKA service implementation, session/device implementation or audit writer/schema.

At `main` (`b34ae18b64b9292f9b014b708e5123a68e4dcf5b`), the complete recursive Git tree contains only:
- `.github/workflows/a3-check.yml`
- `.github/workflows/android-sqlcipher.yml`
- `README.md`

At the specification branch HEAD (`dac395a63b092b6a3c0dbcd32cff9b38efecd41c`), the tree contains those same two workflow files, the root README and the five A1 specification documents under `docs/a1/`. No application implementation paths are present in that snapshot.

**Interpretation:** The requested controls are not verifiable from `akeayu/myfin` at the audited refs. The related `akeayu/myfin-encrypted-storage-poc` repository was also inspected and contains no source files beyond its README. This is recorded as **absent from the inspected repository snapshots / unverified**, not as proof that no implementation exists in another repository, unlisted private branch, deployment, external identity provider or service. No production system was accessed.

## 2. Repository evidence and method

### 2.1 Refs and tree evidence

| Ref | SHA | Observed tree |
|---|---|---|
| `main` | `b34ae18b64b9292f9b014b708e5123a68e4dcf5b` | Root README + two workflow files |
| `docs/a1-master-blueprint-v0.1` | `dac395a63b092b6a3c0dbcd32cff9b38efecd41c` | Root README + two workflow files + five A1 documents |

The recursive Git tree responses were complete (`truncated=false`). A related private repository, `akeayu/myfin-encrypted-storage-poc`, was also discovered and inspected at `main` SHA `d11a9766080d94a2ffc06b2dc74f06ba318dbd4d`; its complete tree contains only `README.md` and no implementation files. It therefore adds no verifiable database/encryption source evidence. The audit also fetched and inspected the five A1 documents and both workflow files at the specification branch revision.

### 2.2 Evidence classification

- **Present:** a source/configuration artifact is visible at the audited ref.
- **Partial:** some relevant implementation evidence exists, but the control is incomplete.
- **Absent from snapshot:** no relevant implementation artifact exists in the inspected Git tree.
- **Unverified:** the behavior cannot be established from repository artifacts.
- **Blocked:** required source, environment or test evidence is unavailable.

No runtime behavior is classified as implemented based only on target specifications or workflow names.

## 3. Findings register

### A2-SEC-001 — Application implementation is absent from the inspected repository tree
**Severity:** Critical  
**Status:** Absent from snapshot / audit blocked  
**Repository evidence:** Recursive tree for `main` SHA `b34ae18b64b9292f9b014b708e5123a68e4dcf5b` contains only `README.md` and the two files under `.github/workflows/`. The specification branch adds `docs/a1/*`, but no application source.  
**Gap:** No source paths exist here to map identity, database, authentication, authorization, IROKA, sessions or audit controls to executable code.  
**Risk:** Security and financial controls cannot be assessed, tested or release-gated from this repository. A specification-only repository state must not be represented as a functioning platform.  
**Required test/evidence:** Identify the authoritative application repository/repositories and exact branches/SHAs; obtain complete source trees and dependency manifests; repeat the A2 inventory against those refs. No implementation test can be run against missing source.

### A2-SEC-002 — Identity model and account lifecycle are not inspectable
**Severity:** High  
**Status:** Absent from snapshot / unverified  
**Expected evidence:** User/principal models, identifier normalization and verification, account-state transitions, organization membership model, identity provider configuration and lifecycle services.  
**Observed repository paths:** None. No identity model, migration, route, service or configuration file is present in the audited tree.  
**Gap:** Cannot verify stable principal IDs, email/phone uniqueness, account state enforcement, identity linking, organization membership or service-principal isolation.  
**Risk:** Account takeover, duplicate identity, unauthorized membership and broken ownership/tenant boundaries cannot be ruled out.  
**Required tests:** Identity lifecycle state-transition tests; normalized identifier uniqueness/concurrency tests; account enumeration tests; verified OIDC subject-linking tests; cross-tenant membership tests; service-principal separation tests.

### A2-SEC-003 — Database schema, migrations and tenant constraints are not inspectable
**Severity:** Critical  
**Status:** Absent from snapshot / blocked  
**Expected evidence:** Migration directories, ORM/schema definitions, connection configuration, tenant keys, composite foreign keys, unique constraints, transaction boundaries and database engine/version declarations.  
**Observed repository paths:** None. No migration, schema, ORM model or database package/configuration is present in the audited tree.  
**Gap:** Cannot verify tenant keys, referential integrity, financial precision, ledger constraints, isolation level, row-level security, migration ordering or PostgreSQL/MySQL compatibility.  
**Risk:** Cross-tenant references, inconsistent financial data, duplicate records, unsafe migrations and unbalanced or partial posting cannot be ruled out.  
**Required tests:** Fresh-install and upgrade migration tests; tenant composite-FK and uniqueness tests; cross-tenant negative tests; transaction rollback/concurrency tests; numeric precision and debit/credit invariants; PostgreSQL integration suite; MySQL suite only if explicitly supported.

### A2-SEC-004 — Authentication routes and credential controls are not inspectable
**Severity:** Critical  
**Status:** Absent from snapshot / unverified  
**Expected evidence:** Login/registration/recovery routes, password hashing service, OTP storage/delivery, rate limiting, OIDC callbacks, MFA enrollment, recovery-code handling and authentication tests.  
**Observed repository paths:** None.  
**Gap:** Cannot verify the documented 6-character minimum, adaptive salted password hashing, account-enumeration resistance, OTP expiry/replay controls, MFA, OIDC validation or recovery safeguards.  
**Risk:** Credential compromise, account enumeration, OTP replay, insecure identity linking and account-recovery abuse cannot be ruled out.  
**Required tests:** SEC-001–SEC-005 from the A1 security matrix, including password-hash inspection, login/recovery enumeration, OTP replay/expiry/rate limits, MFA action binding and invalid OIDC issuer/audience/signature/nonce/state/redirect rejection.

### A2-SEC-005 — Authorization, role/policy enforcement and tenant middleware are not inspectable
**Severity:** Critical  
**Status:** Absent from snapshot / blocked  
**Expected evidence:** Role/permission schema, policy/gate definitions, route middleware, resource authorization, tenant-resolution middleware, delegation checks, service scopes and approval separation logic.  
**Observed repository paths:** None.  
**Gap:** Cannot verify default-deny behavior, explicit-deny precedence, tenant context derivation, resource-level authorization, privilege boundaries, delegation expiry, separation of duties or execution-time revalidation.  
**Risk:** Privilege escalation, cross-tenant data exposure, self-approval and unauthorized financial operations cannot be ruled out.  
**Required tests:** SEC-009–SEC-014; direct API authorization tests; tenant ID substitution tests; role assignment escalation tests; delegation expiry/revocation tests; incompatible-role and self-approval tests; authorization-cache invalidation tests.

### A2-SEC-006 — IROKA service identity, scopes, consent and revocation are not inspectable
**Severity:** Critical  
**Status:** Absent from snapshot / blocked  
**Expected evidence:** IROKA client/service registration, grant/consent schema, token issuance/validation, scope enforcement, context retrieval, proposal endpoints, event handlers, revocation outbox and acknowledgement processing.  
**Observed repository paths:** None. The A1 contract exists only as documentation at `docs/a1/API-IROKA-INTEGRATION-CONTRACTS.md`; no endpoint or service implementation is present.  
**Gap:** Cannot verify that IROKA is a separate service principal, that scopes are enforced at every request, that tenant/actor context is cryptographically bound, or that revocation invalidates reads, jobs, contexts and proposals.  
**Risk:** AI or connector access could exceed consent, cross tenant boundaries or bypass MYFIN financial authority.  
**Required tests:** SEC-015–SEC-017; prohibited-scope denial tests; grant version and expiry tests; consent revoke during active read/job/stream tests; 5-second propagation target measurement; IROKA outage fail-closed tests; prompt-injection/tool-escalation tests; proposal execution reauthorization tests.

### A2-SEC-007 — Session, refresh-token and device-trust implementation is not inspectable
**Severity:** High  
**Status:** Absent from snapshot / unverified  
**Expected evidence:** Session/device models, access/refresh token code, rotation/replay detection, logout/revocation endpoints, expiry enforcement, device key binding and native secure-storage implementation.  
**Observed repository paths:** None.  
**Gap:** Cannot verify server-side logout, token-family revocation, idle/absolute expiry, refresh replay detection, device revocation or secure client token storage.  
**Risk:** Stolen or replayed credentials may remain usable; session revocation and device-loss recovery cannot be relied upon.  
**Required tests:** SEC-006–SEC-008; refresh rotation and replay; logout invalidation; password-reset revocation; device revoke; expiry enforcement; multi-device session isolation; Android secure-storage inspection.

### A2-SEC-008 — Audit schema, writer, integrity and monitoring are not inspectable
**Severity:** High  
**Status:** Absent from snapshot / blocked  
**Expected evidence:** Audit/event migrations, append-only writer, integrity/hash/signature mechanism, access controls, privileged-read logging, correlation IDs, alert rules and retention configuration.  
**Observed repository paths:** None.  
**Gap:** Cannot verify complete actor/resource/tenant attribution, immutability, tamper detection, audit access restrictions, log redaction or IROKA-to-ledger correlation.  
**Risk:** Security incidents and financial actions may not be attributable or forensically reconstructable.  
**Required tests:** SEC-020–SEC-021; unauthorized audit mutation denial; tamper-detection verification; privileged audit-read logging; secret/PII log scanning; cross-service correlation and retention/deletion tests.

### A2-SEC-009 — Existing workflows do not currently provide evidence for the requested security controls
**Severity:** High  
**Status:** Partial CI configuration; functional coverage unverified  
**Observed paths:**  
- `.github/workflows/a3-check.yml` (blob `73d20f0c09041d375aa4a6b2516c2b56513e711a`)  
- `.github/workflows/android-sqlcipher.yml` (blob `e74c197954580df332e35ec286c8dfed68d32da7`)  
**Evidence:** The A3 workflow installs Node.js and runs `npm install` then `npm run check`. The Android workflow runs `npm run check`, builds a smoke app, generates a Capacitor project, builds APKs and invokes Android smoke scripts. Neither workflow defines identity, authorization, tenant-isolation, IROKA, session or audit test jobs.  
**Additional blocker:** The audited Git trees contain no `package.json`, lockfile, `scripts/`, Gradle project or application source, although the workflows reference these inputs. Workflow execution against this exact tree is therefore not supported by the visible repository contents.  
**Trigger scope:** Both workflows' pull-request trigger is restricted to base branch `feat/a3-ci-validation-base`; the documentation branch is not in that PR trigger filter. Both define `workflow_dispatch`, but no run was started as part of this read-only audit.  
**Risk:** A green result from these workflows, if obtained on a different source state, would not prove the security controls in this audit. Current repository workflow inputs appear incomplete at the audited refs.  
**Required tests/evidence:** Restore or identify the authoritative app source and lockfile; make workflow triggers and checkout refs explicit; run the workflows against exact target SHA; add dedicated security test jobs for SEC-001–SEC-027; inspect all job logs and skipped steps.

### A2-SEC-010 — Privacy, encryption, key management and backup controls are not inspectable
**Severity:** High  
**Status:** Absent from snapshot / unverified  
**Expected evidence:** Encryption libraries/configuration, KMS/HSM or key-custody design, secret management, TLS configuration, encrypted object storage, backup jobs, restore procedures, privacy notices, export/deletion workflows and retention policy.  
**Observed repository paths:** None.  
**Gap:** Cannot verify encryption at rest/in transit, key rotation/recovery, encrypted backup integrity, deletion propagation, legal holds, export controls or model-provider data handling.  
**Risk:** Sensitive financial and identity data could be exposed, retained improperly or unrecoverable after key/backup failure.  
**Required tests:** SEC-018–SEC-019 and SEC-022–SEC-024; key rotation/restore; encryption configuration inspection; export authorization/expiry; deletion tombstone propagation; legal-hold exceptions; backup restore and tenant-isolation tests.

## 4. Control coverage summary

| Domain | Repository evidence at audited refs | Audit classification | Priority |
|---|---|---|---|
| Identity/principals | No source/schema | Absent from snapshot; unverified | P0 |
| Database/migrations/tenant constraints | No source/schema | Absent from snapshot; blocked | P0 |
| Authentication/credentials/MFA/OIDC | No source/config | Absent from snapshot; unverified | P0 |
| Authorization/roles/policies | No source/config | Absent from snapshot; blocked | P0 |
| IROKA identity/scopes/consent/revocation | Contract docs only | Target specified; implementation absent from snapshot | P0 |
| Sessions/refresh/device trust | No source/client storage code | Absent from snapshot; unverified | P1 |
| Audit/integrity/monitoring | No source/schema/config | Absent from snapshot; blocked | P1 |
| Privacy/encryption/keys/backups | No source/config | Absent from snapshot; unverified | P1 |
| CI/security tests | Two generic workflows; no app inputs visible | Partial workflow definitions; security coverage absent | P0 |

## 5. A1 security acceptance matrix disposition

The 27 tests listed in `docs/a1/SECURITY-IDENTITY-AUTHORIZATION-PRIVACY.md` are requirements only. No executable test suite or run evidence was found in the audited repository tree.

| Test IDs | Coverage | Result |
|---|---|---|
| SEC-001–SEC-005 | Password, enumeration, OTP, MFA, OIDC | Not runnable — implementation/test source absent |
| SEC-006–SEC-008 | Session, refresh replay, device revoke | Not runnable — implementation/test source absent |
| SEC-009–SEC-014 | Tenant isolation, query/export, cache/job, escalation, duties, delegation | Not runnable — implementation/test source absent |
| SEC-015–SEC-017 | IROKA scopes, revocation, prompt injection | Not runnable — implementation/test source absent |
| SEC-018–SEC-019 | Encryption and key rotation/recovery | Not runnable — implementation/config absent |
| SEC-020–SEC-021 | Audit tampering and sensitive logging | Not runnable — implementation/config absent |
| SEC-022–SEC-027 | Export, deletion/legal hold, backup, support, outage, incident revocation | Not runnable — implementation/config absent |

No test was marked passed or failed because none could be executed against an inspectable implementation.

## 6. Required next actions

### P0 — Restore authoritative implementation visibility
1. Identify the authoritative MYFIN application repository/repositories and exact branch/commit SHAs.
2. Confirm whether backend, Android/web client, database migrations and IROKA adapter live in separate repositories.
3. Provide or expose the source trees and lockfiles needed for a true A2 audit.
4. Re-run the source inventory against those exact refs; do not infer implementation from A1 documents.

### P0 — Build a source-to-control evidence map
For every identity, database, authentication, authorization and IROKA control, record:
- Exact path and symbol/table/configuration.
- Request/data flow and enforcement point.
- Tenant and actor context source.
- Failure behavior.
- Existing test path and exact command/workflow.
- Exact-SHA run ID, complete logs, skipped tests and artifact evidence.

### P1 — Verify session, audit and privacy controls
Inspect client secure storage, session revocation, audit integrity, cryptographic key custody, data retention, deletion, export and backup recovery after source visibility is restored.

### P1 — CI readiness
Reconcile workflow triggers and checkout refs with the canonical branch model; ensure workflow inputs exist at the target SHA; add security-focused test jobs. Do not claim security acceptance from generic type/unit or APK smoke jobs.

## 7. A2 disposition

**Read-only repository inspection:** Completed for the two available Git trees and their visible files.  
**Implementation verification:** Blocked — application source and schema are not present in the inspected repository snapshot.  
**Security acceptance:** Not established.  
**A1 freeze:** Not recommended until A1 cross-document findings are resolved and implementation architecture can be reconciled.  
**A3 implementation:** Not started or authorized by this audit.  
**Merge/deployment:** Not authorized.

This audit must be superseded by a source-backed A2 audit once the authoritative application repositories and refs are identified.
