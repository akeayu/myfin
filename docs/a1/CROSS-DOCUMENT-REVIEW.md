# MYFIN A1 Cross-Document Consistency Review

**Review ID:** A1-REV-001  
**Reviewed revision:** `dac395a63b092b6a3c0dbcd32cff9b38efecd41c`  
**Date:** 2026-12-12  
**Status:** Review completed; A1 remains Draft v0.1 and is not frozen  
**Scope:** Master blueprint, module inventory, database/data ownership, API–IROKA contracts, and security/identity/authorization/privacy specification.

## 1. Executive result

The five documents are broadly aligned on the central authority model: MYFIN is the system of record; IROKA is a constrained intelligence client; MYFIN owns identity, authorization, approval and financial posting; the General Ledger is the sole authority for posted accounting history; tenant context must be validated server-side; and proposals are not execution authority.

No contradiction was found that reverses these foundational principles. However, A1 is **not ready to freeze**. One API path inconsistency requires correction, and several material architecture, policy, privacy and operational decisions remain open. The documents also require a more explicit traceability matrix from module ownership to data owner, API contract, security control and acceptance test.

This is a document review only. It does not validate current implementation or authorize A3, merge or deployment.

## 2. Cross-document alignment confirmed

| Topic | Consistent position | Documents |
|---|---|---|
| System authority | MYFIN owns users, tenant membership, authorization, financial records, approvals and posting. IROKA cannot become an independent authority. | Master §1, §9; Module §§1, 7; API §§1, 3; Security §§2, 8 |
| Ledger | General Ledger is the sole authority for posted journals; corrections use reversals/adjustments; posting is atomic and idempotent. | Master §8; Module §§1, 3; Database §§5–6; API §4 |
| Tenant isolation | Tenant context is derived from authenticated membership and revalidated; caller-supplied tenant IDs are selectors, not proof. | Master §§4, 10; Module §§1, 10; Database §3; API §3; Security §6 |
| IROKA permissions | IROKA uses bounded, tenant-scoped grants; prohibited ledger, balance, approval and identity-admin write scopes are absent. | Master §9; Module §7; API §3.2; Security §8.2 |
| Approval boundary | IROKA may propose but cannot approve itself; MYFIN revalidates actor, consent, limits, policy and approvals at execution. | Master §9; Module §7; API §4.3–4.5; Security §7.4–8 |
| Database direction | PostgreSQL is the primary target; MySQL support is conditional on explicit compatibility testing. | Master §7.1; Database §§2, 15 |
| Modular monolith | Module boundaries are logical ownership boundaries, not a requirement for separate deployables. | Master §7; Module §1 |
| Security status | Specifications describe target controls and explicitly disclaim implementation evidence. | A1 README; Master §7, §17; API opening note; Security opening note |

## 3. Findings requiring resolution

### A1-C01 — Proposal endpoint namespace is inconsistent
**Severity:** Medium  
**Evidence:** API contract §4.3 creates proposals at `POST /api/v1/iroka/proposals`; §§4.4–4.5 validate, execute and read them at `/api/v1/proposals/{proposal_id}...`.  
**Gap:** The resource namespace changes between create and subsequent lifecycle operations. It is unclear whether these are IROKA-facing routes, shared MYFIN proposal routes, or separate command endpoints.  
**Risk:** Client/server contract drift, inconsistent authorization middleware, route ambiguity and incomplete contract tests.  
**Required resolution:** Select one canonical proposal resource namespace or explicitly define the boundary between IROKA submission routes and MYFIN-owned proposal lifecycle routes. Document actor/delegation requirements, scopes, authentication, idempotency, response codes and versioning for every lifecycle endpoint. Add OpenAPI examples and contract tests for create → validate → approve → execute → read status.  
**Owners:** API architecture + IROKA integration.

### A1-C02 — Personal workspace-to-tenant mapping remains unresolved
**Severity:** High  
**Evidence:** Database §19 leaves open whether a personal account maps to a dedicated tenant or a personal organization inside a tenant. Security §6.1 defines tenant/workspace boundaries but does not settle the physical ownership mapping.  
**Gap:** The tenancy model is not sufficiently final to freeze key constraints, unique indexes, foreign keys, membership rules and personal-to-business transitions.  
**Risk:** Cross-tenant leakage, ownership migration complexity and incompatible authorization assumptions.  
**Required resolution:** Approve a canonical identity → personal workspace → tenant → organization → legal entity mapping, including conversion/join flows and immutable ownership semantics. Update the ERD and tenant lifecycle tests.

### A1-C03 — Authorization decision contract needs one normative model
**Severity:** High  
**Evidence:** Module inventory assigns roles, permissions, policy decisions, delegation and separation of duties to FND-03. Security §7 describes RBAC + contextual/resource checks. API §3 describes scopes and grant evaluation.  
**Gap:** The documents do not yet provide one end-to-end normative decision sequence showing how user identity, active tenant membership, role, permission, resource attributes, delegated actor, IROKA grant and transaction policy combine.  
**Risk:** Different modules may implement different authorization semantics or treat an IROKA scope as sufficient user authority.  
**Required resolution:** Publish one canonical authorization decision model and decision record. Specify deny precedence, policy versioning, cache invalidation, service-to-service identity, delegated actor binding and authorization revalidation at execution. Map each IROKA scope to the underlying MYFIN permission and resource policy.

### A1-C04 — Session, token and identity-provider choices remain open
**Severity:** High  
**Evidence:** Security §16 and API §14 leave provider/profile, token lifetimes, client authentication, key rotation and exact session limits open.  
**Gap:** The session model is structurally defined but cannot yet be implemented consistently across Android, web and service clients.  
**Risk:** Incompatible client behavior, weak revocation, insecure refresh handling or costly identity-provider rework.  
**Required resolution:** Select the identity/session architecture; define access/refresh token format, audiences, lifetimes, rotation/replay handling, cookie/native storage profile, OIDC flow, key rotation and migration compatibility.

### A1-C05 — Retention, deletion and model-provider data governance are not finalized
**Severity:** High  
**Evidence:** Database §19, API §14 and Security §§11.5, 16 defer jurisdictional retention, model traces, residency, deletion, legal hold and provider/subprocessor decisions.  
**Gap:** No approved retention schedule or processor data-flow register exists in the A1 set.  
**Risk:** Unlawful or excessive retention, inability to honor deletion, uncontrolled AI-provider exposure and non-reproducible compliance posture.  
**Required resolution:** Define data classes, purposes, legal basis, storage/processing location, retention trigger/duration, processor/subprocessor, deletion propagation, backup expiry and legal-hold behavior. Treat Ethiopia-specific obligations as a validated jurisdiction pack, not an assumption.

### A1-C06 — Physical tenant isolation and database portability require an explicit decision
**Severity:** Medium  
**Evidence:** Database §§2–3 and §15 describe PostgreSQL primary, optional row-level security and conditional MySQL compatibility; §19 leaves physical schema/RLS strategy open.  
**Gap:** Application-level checks, composite constraints, RLS and supported-engine behavior are not selected as a complete defense-in-depth profile.  
**Risk:** Tenant isolation may depend on fragile query discipline; engine-specific constraints may diverge.  
**Required resolution:** Decide the PostgreSQL tenant-isolation profile, migration policy, connection/session context handling, privileged bypass controls and exact MySQL compatibility scope. Add cross-engine tests only for engines explicitly supported.

### A1-C07 — Audit ownership is defined but the operational evidence model is incomplete
**Severity:** Medium  
**Evidence:** Module inventory assigns append-only audit to FND-06; Database §9 defines audit/event records; Security §10 specifies event categories and integrity; API §10 requires correlated integration audit.  
**Gap:** A single canonical event envelope, event taxonomy, integrity mechanism, privileged read-access policy, retention owner and verification procedure are not yet consolidated.  
**Risk:** Audit records may be inconsistent, incomplete, mutable or impossible to correlate across API, IROKA, approval and ledger operations.  
**Required resolution:** Define a shared audit schema and correlation model, actor/delegation/service fields, tenant/resource references, before/after classification, reason codes, integrity verification, append-only enforcement, retention and monitoring. Avoid logging secrets or unnecessary financial payloads.

### A1-C08 — Revocation behavior is aligned but needs a measurable SLO and state semantics
**Severity:** Medium  
**Evidence:** API §3.4 requires immediate MYFIN denial after authoritative revocation and sets a maximum 5-second propagation target. Security §8.3 repeats the same target.  
**Gap:** The target is not yet tied to a defined measurement point, acknowledgement state, retry policy, outage behavior, cache/stream/job inventory or acceptance threshold. The API response example uses `revocation_pending`, while the normative text permits pending only when a durable distributed barrier is required.  
**Risk:** Implementations may treat asynchronous acknowledgement as permission to continue access or disagree about when revocation is effective.  
**Required resolution:** Distinguish authoritative local denial time from downstream cleanup acknowledgement. Define status transitions, deadline measurement, retry/dead-letter handling, operational alert and testable failure behavior. The 5-second figure remains an engineering target, not a verified guarantee.

### A1-C09 — Product breadth exceeds the current module-level release prioritization
**Severity:** Medium  
**Evidence:** Master §6 and Module §§2–8 define broad financial, enterprise, connectivity and AI capability domains; Master §15 lists an initial foundation but does not provide a complete dependency-ordered module release matrix.  
**Gap:** A1 does not yet identify minimum viable capability, deferred modules, prerequisites and independent acceptance gates for every module family.  
**Risk:** A3 scope expansion, circular dependencies and partially implemented financial capabilities being presented as production-ready.  
**Required resolution:** Add a phased module delivery matrix with dependencies, ownership, data contracts, feature flags, test gates and explicit deferred scope.

## 4. Scope registry reconciliation

The 14 IROKA scopes in API §3.2 are reproduced consistently in Security §8.2. The prohibited scopes are also aligned: no ledger write, balance write, approval write, identity administration or wildcard scope.

This is a positive consistency result, not evidence that runtime enforcement exists. A2 must verify each scope at the server boundary, including direct API calls, jobs, cached contexts and proposal execution.

## 5. Required A1 closure sequence

1. Resolve A1-C01 endpoint namespace and publish a versioned API contract.
2. Decide the personal workspace/tenant/legal-entity model.
3. Approve the canonical authorization decision sequence and role/permission mapping.
4. Select identity/session/OIDC and token lifecycle.
5. Approve privacy, retention, processor and jurisdictional data governance.
6. Decide PostgreSQL isolation and supported MySQL compatibility boundaries.
7. Consolidate audit schema, integrity and monitoring.
8. Define measurable revocation SLO and lifecycle semantics.
9. Add a module delivery/dependency matrix and traceability matrix.
10. Re-review all five documents and record explicit versioned sign-off.

## 6. A1 disposition

**Result:** Cross-document review completed with 9 tracked findings.  
**A1 status:** Draft v0.1; not frozen.  
**Implementation status:** Not assessed by this document review.  
**Authorization:** No A3 implementation, merge or production deployment authorization is implied.

A1 may proceed to final review after the findings are resolved or formally deferred with named owners and documented risk acceptance.
