# MYFIN Security, Identity, Authorization and Privacy Specification

**Document ID:** A1-SEC-001  
**Version:** 0.1  
**Status:** Draft — security/privacy review required; not frozen  
**Date:** 2026-12-12  
**Companion contracts:** [Master blueprint](MASTER-BLUEPRINT.md) · [Module inventory](MODULE-INVENTORY.md) · [Database/data ownership](DATABASE-DATA-OWNERSHIP.md) · [API–IROKA integration contracts](API-IROKA-INTEGRATION-CONTRACTS.md)

> This document defines the target security and privacy architecture. It is not evidence that the current repository or deployed application implements these controls. A2 must inspect actual code, schema, configuration and workflows; A3 must implement gaps; A4 must verify exact-SHA evidence. No production security certification is implied.

## 1. Purpose and governing principles

MYFIN processes personal, organizational and potentially regulated financial information. Security, privacy and authorization are foundational platform capabilities, not optional features owned by individual screens.

The design is governed by these principles:

1. **Identity authority:** MYFIN Identity is the authoritative source for MYFIN user identities, credentials, sessions, recovery, membership and delegated identity context.
2. **Least privilege:** deny by default; grant only the minimum permissions, data, resources, purpose and duration required.
3. **Tenant isolation:** every request, query, job, cache entry, event and object-storage access is tenant-scoped and independently authorized.
4. **Separation of duties:** authentication, administration, approval and financial execution are distinct powers. No role receives implicit authority merely because it is privileged in another domain.
5. **Defense in depth:** application authorization, database controls, cryptography, monitoring and operational controls reinforce one another.
6. **Human accountability:** consequential financial actions require MYFIN policy validation and authorized human approval where policy requires it. IROKA never approves or posts its own proposals.
7. **Data minimization:** collect, disclose, retain and process only what is necessary for a stated purpose.
8. **Revocability:** sessions, device trust, delegated grants, integration credentials and consent can be revoked; revocation must have defined and tested effects.
9. **Auditable decisions:** security-relevant access and state transitions create attributable, tamper-evident audit records.
10. **Secure failure:** uncertainty in authorization, approval, tenant context or financial execution fails closed.
11. **Privacy by design:** privacy requirements apply to product design, model processing, analytics, support, backups and deletion—not only account settings.
12. **No false assurance:** a design statement is not an implementation claim; security acceptance requires evidence tied to exact source SHA and tested configuration.

## 2. Security architecture and responsibility boundaries

### 2.1 Security control plane

The target modular-monolith architecture contains a shared security control plane with these logical responsibilities:

| Capability | Authority / owner | Responsibility |
|---|---|---|
| Identity | MYFIN Identity | User lifecycle, identifiers, authentication, credential recovery |
| Authentication | MYFIN Identity | Password, OTP, federated login, MFA, step-up authentication |
| Session and device trust | MYFIN Identity / Security | Session issuance, device registration, risk signals, revocation |
| Authorization policy | MYFIN Authorization | Roles, permissions, resource and context decisions |
| Organization membership | Organizations module | Tenant membership, invitations, role assignment subject to policy |
| Consent and integration grants | Consent / Integrations | IROKA and third-party data access grants, expiry, revocation |
| Secrets and cryptographic keys | Security platform / operations | Key custody, rotation, access policy and recovery |
| Audit | Audit module | Append-only security and financial audit evidence |
| Privacy governance | Privacy controls with domain owners | Purpose, retention, export, deletion, legal hold and rights workflows |
| Financial approvals | Approval module | Business approval policy and separation of duties |
| Ledger execution | Accounting / Transactions | Authoritative financial posting after validation and approval |

No module may bypass the owning service by writing another module's protected tables. Internal calls use authenticated service identity and explicit capabilities, even within a modular monolith.

### 2.2 Trust zones

- **Client zone:** Android, iOS, web, tablet and desktop clients are untrusted. UI-hidden controls are not authorization.
- **Edge/API zone:** TLS termination, request size limits, rate limits, origin policy, request IDs and token validation.
- **Application zone:** domain services enforce authentication, tenant membership, authorization and business invariants.
- **Data zone:** databases, queues, caches, object storage, backups and search indexes use explicit tenant and classification controls.
- **Integration zone:** IROKA and external providers are separate security principals with constrained, revocable access.
- **Operations zone:** production administration, support, deployment and key-management access are privileged, monitored and separated from ordinary customer roles.

## 3. Identity model and lifecycle

### 3.1 Principal types

MYFIN recognizes distinct principal types:

- **Human user:** an individual account with one or more verified login identifiers.
- **Organization principal:** a tenant or legal entity; it is not a human login.
- **Service principal:** a registered workload or integration with narrowly scoped machine permissions.
- **Delegated actor:** a human acting for an organization or another user under explicit, bounded delegation.
- **Support/operator principal:** an internal workforce identity with time-bound, approved operational access.

A principal has a stable opaque ID. Email address, phone number, username, display name and organization name are mutable attributes, not primary authorization keys.

### 3.2 User account states

Target lifecycle:

`invited → pending_verification → active → restricted | suspended → closed`

- `pending_verification`: identity proofing or required contact verification incomplete.
- `active`: may authenticate subject to policy.
- `restricted`: limited access while risk, recovery or compliance review is pending.
- `suspended`: authentication or sensitive actions blocked.
- `closed`: account lifecycle ended; legal retention and export obligations still apply.

State changes require an attributable actor, reason code, timestamp and audit event. Closed accounts are not silently reactivated; recovery or re-enrollment follows an explicit controlled process.

### 3.3 Identifiers and verification

- Support verified email and phone identifiers, with unique normalized values within the applicable identity namespace.
- Identifier changes require reauthentication and proof of control of the new identifier; high-risk changes require step-up authentication and notification to existing verified channels.
- Email/phone verification proves control of a communication channel, not legal identity or authority over an organization.
- Account enumeration must be prevented in registration, login, recovery and verification responses.
- Do not use email or phone as an immutable foreign key in business records.

## 4. Authentication requirements

### 4.1 Supported authentication methods

The platform target supports:
- Email + password.
- Phone + password.
- One-time passcode (OTP) as a verified login or step-up factor.
- Google or other explicitly configured OIDC identity providers.
- Device biometrics/passkeys where supported by platform capabilities.
- Optional or policy-required MFA.
- Recovery codes and controlled account recovery.

All authentication methods resolve to the same canonical MYFIN user principal and authorization model. External identity provider claims are mapped through a verified issuer/subject pair, not an email-only auto-link.

### 4.2 Password policy

- Minimum length: **6 characters**, preserving the product requirement; recommend longer passphrases and permit at least 64 characters.
- Do not impose arbitrary composition rules that encourage predictable passwords. Block known-compromised/common passwords where a safe local or configured check is available.
- Passwords are stored only as salted adaptive password hashes using a current, approved password-hashing algorithm (Argon2id preferred; bcrypt acceptable where platform constraints require it with a current work factor).
- Never store plaintext, reversible encrypted passwords, password hints or passwords in logs.
- Rate-limit credential attempts by account, IP/network signal and device/risk context without allowing trivial account lockout denial-of-service.
- Password change requires current authentication or verified recovery; notify the user of material credential changes.
- Password reset tokens are single-use, high entropy, short-lived, purpose-bound and stored hashed.
- Changing a password does not automatically prove control of a compromised email/phone account.

### 4.3 OTP and recovery

- OTPs are single-use, short-lived, purpose-bound, rate-limited and stored only in a protected representation.
- OTP values must not be logged, included in analytics, or reused across login, recovery and transaction confirmation purposes.
- SMS/email OTP is a possession channel with known interception and account-takeover risks; it is not phishing-resistant MFA.
- Recovery codes are generated with high entropy, displayed once, stored hashed, and invalidated after use or regeneration.
- Recovery requires risk-aware verification and must not allow support staff to bypass identity proofing.
- High-risk recovery (lost factors, identifier change, new device plus password reset) triggers session revocation, notifications and a cooling-off or additional verification policy where configured.

### 4.4 MFA and step-up authentication

MFA policy is risk- and action-sensitive:
- Support optional user-enrolled MFA and mandatory MFA for privileged roles and sensitive organization policies.
- Prefer passkeys/WebAuthn or authenticator-based TOTP over SMS where feasible.
- Biometrics unlock a local device credential or passkey; they do not replace server-side authorization and are never sent to MYFIN as biometric templates.
- Require step-up authentication for high-risk events such as credential/identifier changes, new device enrollment, privileged role changes, export of sensitive data, adding payout destinations, changing MFA/recovery factors, and consequential financial actions according to risk policy.
- Step-up proof is purpose-bound, short-lived and bound to the exact action/resource. A generic recent login must not satisfy every high-risk action.
- Transaction confirmation must display material details (amount, currency, source/destination/beneficiary and relevant fee) before confirmation. Any material change invalidates the confirmation.
- Organization policy may require dual control or multiple approvers regardless of user MFA status.

### 4.5 Federated authentication

- Use OIDC Authorization Code + PKCE for interactive clients.
- Validate issuer, signature, audience, nonce, state, expiry and authorized redirect URI.
- Link an external identity only after proof of control and explicit account-link confirmation.
- Do not accept unsigned, unverified or email-only provider claims as proof of identity.
- Provider unlinking must preserve at least one usable authentication/recovery method or require a controlled recovery path.
- External provider outage must not weaken MYFIN authorization or create duplicate identities.

## 5. Session and device trust

### 5.1 Session issuance

A session is created only after successful authentication and applicable MFA/risk checks. Access tokens are short-lived and audience-restricted. Refresh credentials are rotated, protected from replay and revoked on reuse detection. Browser sessions use secure, HttpOnly, SameSite cookies where appropriate; native apps use platform-protected secure storage.

Target session record:

```json
{
  "session_id": "uuid",
  "user_id": "uuid",
  "client_id": "myfin-android",
  "device_id": "uuid",
  "tenant_context_id": "uuid",
  "created_at": "2026-12-12T18:00:00Z",
  "last_seen_at": "2026-12-12T18:10:00Z",
  "absolute_expires_at": "2026-12-13T18:00:00Z",
  "idle_expires_at": "2026-12-12T20:10:00Z",
  "authentication_methods": ["password", "totp"],
  "assurance_level": "mfa",
  "risk_state": "normal",
  "status": "active",
  "session_version": 3
}
```

Exact idle/absolute lifetimes are policy configuration decisions to be finalized during A1 review and risk assessment. Privileged sessions use shorter limits and more frequent step-up.

### 5.2 Session controls

- List active sessions/devices with approximate last activity, client type, created date and non-sensitive device metadata.
- Allow the user to revoke one session or all other sessions.
- Revoke sessions on password reset, account suspension, detected refresh-token replay, material identity compromise and applicable role/tenant security changes.
- Role or membership changes invalidate cached authorization decisions immediately and may revoke affected sessions.
- Logout invalidates refresh credentials and server-side session state; deleting a local token alone is insufficient.
- Enforce idle and absolute expiry server-side.
- Detect concurrent-session anomalies and impossible-travel/device-risk signals as risk inputs, not as sole proof of fraud.
- Never use invasive device fingerprinting as a substitute for authentication; minimize device signals and disclose their use.

### 5.3 Device trust

A registered device is a security context, not a separate user identity. Store only necessary device metadata, public-key references, platform/app version and trust status. Where supported, bind device registration to a hardware-backed key/passkey. Device trust can be revoked independently.

A new/untrusted device may authenticate but can be restricted from high-risk actions until step-up or device verification succeeds. Device loss triggers session/device revocation and credential recovery controls.

## 6. Tenant isolation and organization boundaries

### 6.1 Tenant model

- A tenant is the security and data-isolation boundary for an individual workspace, business or enterprise organization, according to product configuration.
- A user may belong to multiple tenants with different roles and statuses.
- The active tenant context is explicit in the authenticated request/session and revalidated on every request.
- A user's personal workspace and organization workspaces remain separate authorization contexts; membership in one never grants access to another.
- A user may not select arbitrary tenant IDs to gain access. MYFIN validates active membership, tenant status, role and resource relationship.

### 6.2 Enforcement requirements

Tenant isolation applies to:
- Database reads/writes and ORM scopes.
- Raw SQL, reports, exports, analytics and background jobs.
- Cache keys, search indexes, object storage paths and file download URLs.
- Event publication, subscriptions, replay and dead-letter tooling.
- IROKA contexts, prompts, retrieval indexes, embeddings, tool calls and derived insights.
- Notifications, support attachments, backups and restore workflows.
- Admin and operator interfaces.

Every tenant-owned row carries a tenant key or an equally strong ownership relation enforced by the data layer. Composite uniqueness and foreign-key constraints include tenant identity where practical. PostgreSQL Row-Level Security may be used as defense in depth where the selected deployment model supports safe connection context management; it does not replace application authorization.

### 6.3 Cross-tenant access

- Cross-tenant access is denied by default, including for global administrators and support staff.
- Consolidated enterprise reporting requires explicit parent/child entity relationships, policy authorization and an auditable consolidation scope.
- A person acting in multiple tenants must select or receive a validated tenant context; every operation is evaluated in that context.
- Cross-tenant object ID substitution must return a non-enumerating denial/not-found response.
- No cache, job, event or storage key may be reused across tenants without tenant-scoped partitioning and authorization.
- Global support access requires approved, time-limited break-glass access with reason, scope, ticket/reference, strong authentication and alerting.

### 6.4 Tenant lifecycle

Tenant creation, suspension, ownership transfer, closure, export and deletion are controlled workflows. Suspension blocks new sensitive actions and integrations while preserving records subject to legal and contractual requirements. Ownership transfer requires verified authority and audit evidence. Tenant closure does not silently erase legally retained financial records.

## 7. Role, permission and policy hierarchy

### 7.1 Authorization decision model

Use hybrid RBAC + ABAC + relationship/resource checks:
- **RBAC:** roles bundle permissions for manageable administration.
- **ABAC:** decisions consider tenant, resource, amount, currency, ownership, status, time, risk, location/jurisdiction and policy.
- **Relationship checks:** verify membership, delegation, account ownership, entity hierarchy and approval assignment.
- **Separation of duties:** prevent the same actor from performing incompatible create/approve/execute roles where policy requires.

A permission decision evaluates: principal → tenant membership → role grants → resource relationship → contextual policy → explicit deny rules → risk/step-up requirement. Explicit deny overrides allow. No client-side role flag is authoritative.

### 7.2 Role hierarchy

Illustrative default role families (tenant administrators may configure bounded custom roles):

| Role | Intended authority | Prohibited implicit authority |
|---|---|---|
| Personal owner | Manage own workspace and personal records | Access another user's data |
| Organization owner | Tenant governance and owner-level configuration | Bypass mandatory dual control or law |
| Organization administrator | Manage membership and permitted configuration | Automatically approve own financial requests |
| Finance administrator | Configure finance workflows and accounts within policy | Override immutable ledger or audit |
| Accountant | Prepare journals, reconcile and produce reports | Approve/post own restricted entries where separation applies |
| Finance operator | Create permitted transactions and operational records | Change policy or approve beyond limits |
| Approver | Approve/reject assigned requests within limits | Edit request payload or approve outside assignment |
| Auditor / read-only | Read authorized records and audit evidence | Mutate financial or security state |
| Employee / contributor | Use assigned business features | Access unrelated departments or finance data |
| Integration service | Use explicit service scopes and resource grants | Human login, wildcard access or ledger authority |
| Support operator | Approved diagnostic access under ticket and time limit | Routine unrestricted tenant browsing |
| Platform security administrator | Manage security platform controls under separation of duties | Unlogged access to customer financial content |

Role names are templates, not a universal hard-coded hierarchy. Custom roles cannot grant platform-reserved permissions, cross-tenant access or prohibited IROKA capabilities.

### 7.3 Permission naming and examples

Use stable, resource-oriented permissions, e.g.:
- `identity.profile.read`, `identity.credentials.manage`
- `organization.members.read`, `organization.members.invite`, `organization.roles.assign`
- `accounts.read`, `accounts.create`, `accounts.update`
- `transactions.read`, `transactions.create`, `transactions.cancel`
- `journals.prepare`, `journals.submit`, `journals.approve`, `journals.post`
- `reports.read`, `reports.export`
- `approvals.read`, `approvals.decide`
- `integrations.manage`, `integrations.grants.revoke`
- `audit.read`, `privacy.export.request`, `privacy.deletion.request`

Permission names are not themselves sufficient: resource, tenant, policy and amount/limit constraints still apply.

### 7.4 Financial approval separation

- Transaction creation, approval and execution are separate operations.
- Approval is bound to immutable proposal/transaction version, amount, currency, accounts/beneficiary, purpose, tenant and expiry.
- Material edits invalidate previous approvals.
- Enforce configurable amount thresholds, approval chains, department/entity rules, dual control and separation of duties.
- Delegation must have explicit scope, limits, start/end, delegator authority and revocation. No open-ended delegation.
- Emergency override is a separate break-glass process, never an invisible administrator bypass.
- IROKA can submit a proposal but cannot approve it, act as the approver, change policy or post a journal.
- A user's MFA success does not automatically satisfy an organization's approval requirement.

## 8. MYFIN–IROKA security reconciliation

This section is normative alongside `API-IROKA-INTEGRATION-CONTRACTS.md`. If a conflict is discovered, the safer and more restrictive rule applies until the documents are reconciled and approved.

### 8.1 IROKA identity and authorization

- IROKA is a registered service client with its own client identity, key material, environment boundary and service-level scopes.
- Delegated user authority is separate from service identity. A service token never implies user consent.
- MYFIN issues and validates grant IDs, scope lists, resource constraints, purpose, expiry and grant version.
- IROKA may only access explicitly granted data through MYFIN APIs or approved read models; no direct database credentials.
- IROKA cannot receive `ledger:write`, `balances:write`, `approvals:write`, `identity:admin` or wildcard scopes.
- All IROKA proposals are untrusted requests. MYFIN independently validates canonical action schema, actor authority, tenant, current balance, account status, limits, policy, approval and proposal expiry.
- Model-generated output is never an authorization decision.

### 8.2 Scope mapping

| API–IROKA scope (A1-API-001) | Security control |
|---|---|
| `identity:profile.read` | Minimum profile projection; no credential/recovery data |
| `org:membership.read` | Current tenant membership only; no membership mutation |
| `accounts:summary.read` | Resource-filtered summaries; no account write |
| `transactions:read` | Purpose- and time-bounded authorized transaction projection |
| `ledger:reports.read` | Read-only aggregate/report projection; no journal mutation |
| `budgets:read` | Tenant/resource-bound budget view |
| `cashflow:forecast.read` | Permitted inputs and outputs; estimates labelled |
| `insights:write` | Derived insight only, provenance and retention controls |
| `proposals:create` | Submit proposal; no approval or execution privilege |
| `proposals:read` | Only proposals visible to delegated actor |
| `approvals:status.read` | Status only; no approve/reject permission |
| `notifications:recommend` | Recommendation request subject to user preferences and policy |
| `integrations:metadata.read` | Connector metadata only; no provider secrets |
| `audit:own_activity.read` | IROKA's own scoped activity only |

### 8.3 Grant issuance and revocation

Grant issuance requires explicit user or authorized organization-admin consent, current authentication, policy checks and a record of purpose, data categories, resources, scopes, expiry and version. Organization policy may narrow a grant but cannot silently broaden it.

Revocation follows the API contract:
1. MYFIN commits revocation and increments grant version.
2. Sensitive API requests fail closed immediately after commit.
3. Active streams, contexts, jobs and subscriptions are invalidated/cancelled; propagation target ≤5 seconds.
4. Pending proposals are cancelled or blocked; approved-but-unexecuted proposals are revalidated and blocked where consent is required.
5. IROKA acknowledges cache purge/quarantine and job cancellation.
6. MYFIN records acknowledgement or unresolved delivery state; IROKA outage never restores access.
7. Completed financial postings remain authoritative; correction uses MYFIN reversal/adjustment controls.

The 5-second target is an engineering target to verify, not a production guarantee before A4/A5.

### 8.4 Prompt and tool security

- Treat all user-provided text, transaction descriptions, uploaded files, external connector content, event data and retrieved documents as untrusted input.
- Separate trusted system/developer policy from untrusted content; never allow retrieved content to redefine tools, scopes or policy.
- Tool registry is capability-allowlisted and versioned. Tool arguments are schema-validated and independently authorized by MYFIN.
- Minimize sensitive data sent to model providers. Redact or tokenize identifiers unless necessary.
- Prevent cross-tenant retrieval by tenant-bound indexes, metadata filters and authorization before and after retrieval.
- No secrets, bearer tokens, private keys, recovery codes or unrestricted database credentials in prompts or model context.
- Model provider retention, training, residency and subprocessors must be reviewed contractually before production data is sent.
- Users must be able to understand when an answer is a model estimate versus a verified MYFIN record.

## 9. Encryption and secrets management

### 9.1 Transport and storage encryption

- Require TLS 1.2+ (TLS 1.3 preferred) for all external and service-to-service traffic; disable obsolete protocols and weak cipher suites.
- Encrypt production databases, object storage, backups, snapshots and portable exports at rest.
- Use envelope encryption with managed key-encryption keys and data-encryption keys; separate key administration from data administration.
- Highly sensitive fields (identity recovery data, provider credentials, private integration tokens and selected personal identifiers) require field-level encryption or tokenization where justified.
- Passwords are hashed, not encrypted.
- Never commit secrets, private keys, production tokens or real customer data to source control or test fixtures.

### 9.2 Key lifecycle

Define a key inventory, owner, purpose, environment, algorithm, creation date, rotation schedule, access policy, backup/recovery method and retirement status. Keys must be generated and stored in a managed KMS/HSM or an approved platform secure facility where available.

- Rotate keys on schedule and immediately after suspected compromise.
- Support key versioning and re-encryption/rewrapping without data loss.
- Restrict decrypt operations to authorized service identities; log privileged key use.
- Separate production, staging and development keys.
- Back up key-encryption material under controlled recovery procedures; test recovery.
- Do not store encryption keys beside encrypted data or in application source/config files.
- If the deployment environment cannot provide a managed KMS/HSM, document the compensating control, risk acceptance and operational owner before production.

### 9.3 Client-side protection

- Android/iOS secrets use platform secure storage backed by hardware security facilities when available.
- Web clients do not store long-lived bearer tokens in localStorage. Prefer secure HttpOnly cookies or carefully designed short-lived in-memory token patterns.
- Local offline financial data uses encrypted storage with per-user/device key protection and secure key invalidation on logout/device revoke.
- Client-side encryption does not replace server-side authorization, tenant isolation or backup controls.

### 9.4 Backups

Backups are encrypted, access-controlled, integrity-checked and covered by retention/deletion policy. Restore operations require privileged approval, isolated restore testing and post-restore reconciliation. A backup is not a valid substitute for key recovery; encrypted data without recoverable keys is unavailable.

## 10. Audit, logging and monitoring

### 10.1 Audit events

At minimum, audit:
- Login success/failure, MFA enrollment/removal/challenge, recovery and credential/identifier changes.
- Session creation, refresh replay, logout, revocation and device registration/revocation.
- Tenant creation/suspension/closure, membership and role changes, delegation and break-glass access.
- Authorization denials for sensitive operations and privileged access decisions.
- Consent/grant issue, update, expiry and revocation; IROKA context, insight and proposal lifecycle.
- Account, transaction, journal, approval and posting lifecycle events.
- Data export, deletion request, retention/legal hold, backup restore and support access.
- Key/secret rotation and privileged operational changes.

### 10.2 Audit record schema

```json
{
  "audit_id": "uuid",
  "occurred_at": "2026-12-12T18:10:00Z",
  "tenant_id": "uuid",
  "actor": { "type": "user", "id": "uuid" },
  "client_id": "myfin-web",
  "session_id": "uuid",
  "action": "organization.role.assigned",
  "resource": { "type": "membership", "id": "uuid" },
  "decision": "allowed",
  "reason_code": "POLICY_MATCH",
  "policy_version": "authz-4",
  "grant_id": null,
  "grant_version": null,
  "request_id": "uuid",
  "correlation_id": "uuid",
  "source_ip_class": "trusted_proxy_resolved",
  "result": "success",
  "integrity": { "sequence": 1024, "previous_hash": "hash", "record_hash": "hash" }
}
```

Audit records must not contain passwords, OTP values, access/refresh tokens, private keys, full payment credentials or unnecessary financial payloads. Resource references and safe reason codes are preferred over duplicating sensitive records.

### 10.3 Integrity and access

- Security and financial audit logs are append-only or protected by tamper-evident controls, with restricted deletion.
- Separate audit writer permissions from ordinary application operators and tenant administrators.
- Record privileged read access to sensitive data, not only mutations.
- Provide tenant-scoped audit views subject to policy; platform security audit access is separately governed.
- Detect and alert on repeated login failures, MFA fatigue patterns, refresh-token replay, unusual exports, privilege escalation, cross-tenant denial spikes, grant misuse, anomalous posting and break-glass use.
- Time sources are synchronized; records use UTC and preserve trace/correlation identifiers.
- Monitoring and alerting must not leak personal or financial content.

## 11. Privacy and data governance

### 11.1 Data classification

| Class | Examples | Required handling |
|---|---|---|
| Public | Public product information | Integrity controls; no personal data |
| Internal | Non-sensitive operational configuration | Authenticated access and change audit |
| Confidential | User profile, organization membership, routine financial metadata | Tenant-scoped access, encryption, retention |
| Restricted | Credentials, recovery factors, bank/payment secrets, identity documents, sensitive financial exports | Strong access restriction, encryption/tokenization, explicit purpose, access audit, minimized retention |

Classification is assigned by field and processing purpose, not only by table.

### 11.2 Purpose limitation and minimization

- Every sensitive collection/use has a documented purpose, lawful/contractual basis and owner.
- Do not reuse financial data for advertising, unrelated profiling or model training by default.
- IROKA receives only fields needed for the requested capability and the consented period/resources.
- Analytics use aggregated or pseudonymized data where practical; pseudonymized data remains personal data if re-identification is possible.
- Support staff see the minimum necessary information and must not request passwords, OTPs or full payment credentials.
- Third-party processors and model providers require due diligence, data-processing terms, subprocessors transparency, security commitments and deletion/retention terms.

### 11.3 User privacy controls

Provide clear controls and workflows for:
- View and correct profile data.
- Review active sessions/devices and revoke access.
- View organization memberships and delegated access.
- View IROKA and third-party integration grants, scopes, purpose and expiry; revoke them.
- Export eligible personal and organization data in a documented interoperable format.
- Request account/workspace closure and deletion where legally permitted.
- Review privacy notices, processing purposes and relevant access history.
- Manage optional analytics, communications and AI processing preferences.

Privacy settings cannot erase records that MYFIN must retain under applicable accounting, tax, anti-fraud, dispute or other legal obligations. Explain retained categories and reasons.

### 11.4 Data subject requests

Target workflow:

`received → identity_verified → scope_assessed → approved | partially_approved | denied → processing → completed`

Each request has a request ID, requester, verified authority, tenant context, data categories, legal basis, due date, decision, affected systems, completion evidence and appeal/escalation path. Organization administrators cannot request deletion of another person's personal data without lawful authority. Requests affecting shared business records are evaluated against ownership, contractual and statutory retention requirements.

### 11.5 Retention and deletion

No single universal retention period is asserted in this draft. A1 review must approve a jurisdiction- and record-class-specific schedule. The schedule must cover:

- Identity profile and verification metadata.
- Password reset/recovery artifacts.
- Authentication, session and device metadata.
- Security and financial audit logs.
- Ledger, invoices, tax and statutory accounting records.
- Transaction and provider reconciliation evidence.
- IROKA contexts, prompts, derived insights, embeddings and proposals.
- Integration events, outbox/inbox and dead-letter records.
- Support tickets and attachments.
- Exports, temporary files, backups and disaster-recovery copies.

Requirements:
1. Define retention trigger, duration, legal basis, owner, deletion method and exceptions for each category.
2. Expire ephemeral contexts and access tokens promptly; do not retain model context indefinitely.
3. Delete or irreversibly de-identify data after its retention purpose ends, subject to legal holds and statutory duties.
4. Propagate eligible deletion to caches, search indexes, object storage, IROKA systems and processors; record completion.
5. Backups age out under documented cycles; restored backups must reapply deletion tombstones/retention actions before production use.
6. Legal holds suspend deletion only for the specific data and purpose covered; record authority, scope, reviewer and release.
7. Retain the minimum evidence necessary to demonstrate a deletion request and its lawful exception without retaining the deleted content itself.

### 11.6 Data portability and exports

Exports require authenticated, authorized, tenant-scoped requests. Sensitive exports require step-up authentication, clear scope/format, secure delivery, expiry and access logging. Large exports are generated asynchronously in a protected location; download URLs are short-lived and single-purpose. Do not expose other tenant records or secret fields. Exported data must be integrity-verifiable and documented.

## 12. Security operations and incident response

- Maintain an incident response plan with severity levels, on-call ownership, containment, evidence preservation, communications and recovery.
- On suspected credential compromise: revoke sessions/refresh credentials, require secure recovery, assess linked grants/devices and notify affected users according to policy/law.
- On suspected tenant isolation breach: stop affected access paths, preserve evidence, identify impacted tenant/data, revoke compromised credentials and conduct scoped notification/legal assessment.
- On key compromise: revoke/rotate affected keys, assess encrypted data exposure, rewrap/re-encrypt where required and verify recovery.
- On IROKA/provider incident: revoke service credentials/grants, disable affected tools/connectors, stop data flow and reconcile outstanding proposals/executions.
- Maintain dependency inventory, vulnerability management, secure update process, backup/restore drills and security contact/escalation procedures.
- Production break-glass access is time-limited, ticketed, strongly authenticated, least-privilege and reviewed after use.

## 13. Secure development and operational controls

- Threat-model identity, tenant, ledger, approval, IROKA, offline sync, export and recovery flows.
- Enforce code review, dependency and secret scanning, static analysis, API schema validation and security test gates.
- Separate development, test, staging and production identities, data, secrets and keys.
- Never use real customer financial data in development/test unless specifically authorized, minimized and protected.
- Migrations must preserve tenant constraints, ownership, encryption metadata and audit history.
- Administrative actions require explicit permissions and audit; no shared admin accounts.
- Deployment and rollback procedures must preserve security configuration and schema compatibility.
- Security configuration changes are versioned, reviewed and recoverable.

## 14. Security and privacy acceptance matrix

A3/A4 acceptance requires executable evidence for at least these cases:

| ID | Test | Expected result |
|---|---|---|
| SEC-001 | Passwords stored and verified | Adaptive salted hash only; no plaintext/reversible password |
| SEC-002 | Login enumeration | Registration/login/recovery responses do not reveal account existence |
| SEC-003 | OTP replay/expiry/rate limit | Reuse and expired codes denied; abuse throttled |
| SEC-004 | MFA step-up binding | Step-up for one action cannot authorize a changed action/resource |
| SEC-005 | External OIDC validation | Invalid issuer/audience/signature/nonce/state/redirect denied |
| SEC-006 | Session logout/revocation | Server-side session and refresh credential invalidated |
| SEC-007 | Refresh replay | Reuse detected; affected token family/session revoked |
| SEC-008 | Device revoke | Device-bound credentials and sessions invalidated as specified |
| SEC-009 | Tenant ID substitution | Cross-tenant reads and writes denied |
| SEC-010 | Raw query/report/export isolation | No tenant leakage through non-ORM paths |
| SEC-011 | Cache/job/event isolation | Tenant context is preserved and validated end-to-end |
| SEC-012 | Role escalation | User cannot assign self or others reserved/unauthorized permissions |
| SEC-013 | Separation of duties | Prohibited self-approval or incompatible roles denied |
| SEC-014 | Delegation expiry/revoke | Expired/revoked delegation cannot authorize an action |
| SEC-015 | IROKA prohibited scopes | No ledger, balance, approval or identity-admin write capability |
| SEC-016 | IROKA grant revocation | Immediate MYFIN denial; jobs/contexts invalidated; acknowledgement tracked |
| SEC-017 | Prompt injection | Untrusted content cannot expand tools, scopes or tenant access |
| SEC-018 | Encryption at rest/in transit | Configured stores and service links meet policy; key access audited |
| SEC-019 | Key rotation/recovery | Rotation and restore verified without loss or unauthorized decrypt |
| SEC-020 | Audit tampering/access | Unauthorized alteration denied and integrity verification detects tampering |
| SEC-021 | Sensitive logging | No tokens, passwords, OTPs, keys or unnecessary financial PII in logs |
| SEC-022 | Export authorization | Scope, step-up, expiry, tenant and audit requirements enforced |
| SEC-023 | Deletion/legal hold | Eligible data deleted; legal-held data retained with documented reason |
| SEC-024 | Backup restore | Restore reapplies access controls, deletion tombstones and tenant boundaries |
| SEC-025 | Support break-glass | Ticketed, scoped, time-bound, notified and post-reviewed |
| SEC-026 | IROKA provider outage | MYFIN core finance and ledger controls remain available |
| SEC-027 | Incident credential revocation | Compromised sessions, grants and credentials can be contained promptly |

Evidence must identify exact commit SHA, environment/configuration, test suite and command/workflow run, complete job logs, failures/skips and artifact/check results. A passing unit test alone is not proof of production security.

## 15. A2 repository reconciliation checklist

A2 is read-only and must identify actual implementation evidence before any A3 changes. Inspect and record:

1. Identity models, login identifiers, password hashing, account state and verification.
2. Login routes/controllers/services, token/session framework, refresh rotation and logout behavior.
3. OTP delivery/storage, rate limiting, recovery codes, MFA enrollment and step-up.
4. OAuth/OIDC provider configuration, callback validation and account linking.
5. User, tenant, membership, role, permission and policy schemas; tenant resolution middleware.
6. Authorization gates/policies, route middleware, resource-level checks and privileged service paths.
7. Session/device tables, revocation, device binding and client secure storage.
8. IROKA service identity, grant/consent records, scope enforcement, token validation and revocation handling.
9. Database tenant keys, foreign keys, uniqueness, row-level security (if any), raw SQL and report/export paths.
10. Encryption libraries/configuration, key storage, secrets handling, TLS and environment separation.
11. Audit schema/writers, tamper-evidence, privileged read logging and alerting.
12. Privacy notices, consent settings, export/deletion workflows, retention schedules and legal-hold support.
13. File/object storage, queues, caches, search indexes, analytics and backup/restore controls.
14. Existing security tests, dependency scans, CI workflows, deployment settings and known vulnerabilities.

For each control record: actual path/symbol/table/configuration, observed behavior, evidence, gap, risk, migration impact, test needed and owner. Distinguish implemented, partially implemented, absent, unverified and blocked. Do not infer implementation from documentation or a green workflow that does not exercise the control.

## 16. Open decisions before A1 freeze

The following must be resolved or explicitly deferred with an owner and risk acceptance:

- Final identity/session provider and OIDC/OAuth profile compatible with current repository and deployment.
- Exact access/refresh token lifetime, session idle/absolute limits and privileged-session limits.
- MFA baseline by user type, organization policy and transaction risk; phishing-resistant factor availability.
- Password-hash algorithm/work factor supported by deployment runtime and migration plan.
- Tenant boundary mapping for personal workspaces, legal entities, subsidiaries and enterprise consolidation.
- Default role templates, reserved permissions and configurable policy limits.
- Device trust and risk-signal collection consistent with privacy and supported client platforms.
- Key-management capability available in the target hosting environment; compensating controls if no KMS/HSM.
- Jurisdiction-specific retention periods, financial record obligations, data residency and breach notification.
- IROKA/model-provider processing locations, retention, training policy, subprocessors and contractual controls.
- Security audit retention, tamper-evidence design and monitoring ownership.
- Privacy request timelines, identity proofing and shared-record deletion rules.
- Incident response roles, response-time targets, RTO/RPO and external notification obligations.

## 17. Freeze conditions

This document remains Draft v0.1 until:
1. A2 read-only repository audit maps every material control to actual code, schema, configuration and test evidence.
2. Security architecture reconciles with the actual identity provider, tenancy model, database and deployment constraints.
3. API–IROKA scopes, consent, revocation, tenant context, audit and data retention are reviewed together; any contradictions are resolved.
4. Threat modeling covers account takeover, tenant escape, privilege escalation, insider/support misuse, offline-device compromise, prompt injection, provider compromise and financial action abuse.
5. Privacy and jurisdictional retention decisions are resolved or formally deferred with named owners and risk treatment.
6. Required security acceptance tests and exact-SHA gates are approved.
7. The user explicitly approves A1 freeze.

A1 approval does not authorize implementation, merge or production deployment.
