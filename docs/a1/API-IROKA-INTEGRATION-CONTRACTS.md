# MYFIN–IROKA API and Event Integration Contracts

**Document ID:** A1-API-001  
**Version:** 0.1  
**Status:** Draft — review required; not frozen  
**Date:** 2026-12-12  
**Applies to:** MYFIN platform APIs, IROKA intelligence services, event consumers and integration adapters

> This is a normative design contract for A1. It does not assert that these endpoints, scopes, event handlers or controls are implemented. Runtime behavior must be verified during A2 and implemented/tested during A3.

## 1. Authority and trust boundaries

1. MYFIN is the sole system of record and policy enforcement point for users, organizations, accounts, financial records, approvals, ledger entries, balances and posted transactions.
2. IROKA is an authorized intelligence processor. It may analyze only data covered by an active grant and may return insights, forecasts, explanations and proposed actions.
3. IROKA MUST NOT connect directly to MYFIN production databases, write ledger tables, mutate balances, approve its own proposals, impersonate an approver, or bypass MYFIN business rules.
4. A proposal is not an instruction to execute. MYFIN re-authenticates/re-authorizes the actor, checks current consent, policy, limits, account state and approval requirements at execution time.
5. A user-facing confirmation or IROKA response MUST distinguish observed facts, derived calculations, estimates, assumptions and recommendations.
6. All cross-system calls and events carry tenant, actor, correlation and provenance context. Tenant boundaries are enforced by MYFIN, not trusted from caller-supplied identifiers.

### 1.1 Terms

- **Actor:** authenticated human or explicitly registered service principal.
- **Grant:** revocable, tenant-scoped authorization binding a subject, client, scopes, resources, purpose and expiry.
- **Proposal:** immutable requested business action awaiting MYFIN validation and, where required, human approval.
- **Execution:** MYFIN-owned operation that may create authoritative financial state.
- **Event:** versioned notification of a committed MYFIN domain fact; not a command.
- **Idempotency key:** caller-generated unique key scoped to principal, tenant and operation.

## 2. API conventions

| Concern | Contract |
|---|---|
| Base path | `/api/v1` |
| Media type | `application/json`; event payloads use CloudEvents 1.0 JSON envelope |
| Encoding | UTF-8 |
| Time | RFC 3339 UTC timestamps; preserve original business timezone separately when relevant |
| IDs | Opaque UUIDs; never expose sequential database IDs |
| Money | Decimal strings plus ISO 4217 currency; never binary floating point |
| Pagination | Cursor-based; stable ordering; bounded page size (default 50, max 200) |
| Versioning | Major version in path; additive optional fields within a major version |
| Errors | Stable machine code, safe message, correlation ID and retry classification |
| Request tracing | `X-Request-Id` accepted or generated; `traceparent` supported |
| Conditional writes | `If-Match`/ETag for mutable resources where applicable |
| Idempotency | `Idempotency-Key` required for every proposal creation and execution request |

### 2.1 Common headers

```http
Authorization: Bearer <short-lived-access-token>
Content-Type: application/json
Accept: application/json
X-Request-Id: 6d5f2c2a-9b68-4b10-a53e-3b75a13b
Idempotency-Key: 6d5f2c2a-9b68-4b10-a53e-3b75a13b
traceparent: 00-<32-hex-trace-id>-<16-hex-span-id>-01
```

Tokens MUST be audience-restricted, short-lived, cryptographically validated, and bound to an issuer, subject, client, tenant context and grant version. Refresh tokens are not accepted by resource APIs. Do not put credentials or sensitive financial values in URLs.

## 3. Identity federation and authorization

### 3.1 Trust model

- MYFIN Identity is the authoritative identity provider and grant issuer for MYFIN resources.
- IROKA is registered as a confidential service client with a unique client ID, key rotation, explicit allowed redirect/callback origins (if interactive), and environment-specific credentials.
- Use OAuth 2.1/OIDC-compatible authorization-code + PKCE for user-mediated authorization. Use private-key client authentication (e.g. `private_key_jwt`) for service-to-service calls where supported.
- A service token identifies IROKA as the client; delegated user context is separately represented and cryptographically bound. A service token alone never implies user consent.
- Do not share browser session cookies or long-lived user passwords with IROKA.
- The `tenant_id`, actor and resource scope are derived/validated against MYFIN identity and membership records. Caller-supplied tenant IDs are selectors only, never proof of membership.

### 3.2 Scope registry

Scopes are granular, tenant-qualified at grant evaluation, and deny-by-default.

| Scope | Permitted capability | Explicitly excluded |
|---|---|---|
| `identity:profile.read` | Read minimum profile/display locale | Credentials, recovery secrets |
| `org:membership.read` | Read authorized memberships and roles | Membership mutation |
| `accounts:summary.read` | Read account names, types, currency and permitted summary balances | Account mutation, credentials |
| `transactions:read` | Read permitted transaction metadata and amounts | Create, edit, delete, post |
| `ledger:reports.read` | Read approved ledger/report aggregates | Journal write or ledger mutation |
| `budgets:read` | Read budget and category state | Budget modification |
| `cashflow:forecast.read` | Read permitted cash-flow inputs/outputs | Guarantee of future outcomes |
| `insights:write` | Submit derived insight with provenance | Authoritative financial record creation |
| `proposals:create` | Submit a proposal for MYFIN validation | Approval or execution |
| `proposals:read` | Read proposals visible to the delegated actor | Cross-user or cross-tenant access |
| `approvals:status.read` | Read status of authorized approval workflows | Approve/reject |
| `notifications:recommend` | Request a recommendation notification | Send arbitrary messages or suppress alerts |
| `integrations:metadata.read` | Read connector status/metadata | Retrieve provider secrets |
| `audit:own_activity.read` | Read IROKA's own authorized activity | Read unrestricted organization audit log |

There is deliberately no `ledger:write`, `balances:write`, `approvals:write`, `identity:admin` or wildcard scope available to IROKA.

### 3.3 Grant lifecycle

A grant record MUST contain:

```json
{
  "grant_id": "uuid",
  "tenant_id": "uuid",
  "subject": { "type": "user", "id": "uuid" },
  "client_id": "iroka-prod",
  "scopes": ["accounts:summary.read", "transactions:read", "proposals:create"],
  "resources": [{ "type": "account", "id": "uuid" }],
  "purpose": "personal_financial_assistance",
  "issued_at": "2026-12-12T18:00:00Z",
  "expires_at": "2026-12-12T18:30:00Z",
  "grant_version": 4,
  "status": "active"
}
```

- Grants are least-privilege, purpose-bound, resource-bound where possible, and expire. No implicit indefinite consent.
- Any scope/resource/purpose expansion requires fresh user or authorized organization-admin consent.
- Organization policies may narrow a user's grant; they cannot silently widen it.
- Consent UI must explain data categories, purpose, retention, processing location where known, and revocation effect.
- Tokens carry `grant_id` and `grant_version`; each sensitive request checks current grant status/version against MYFIN authorization state. Short token lifetime is not a substitute for revocation checks.
- Service credentials and delegated grants are distinct credentials and independently revocable.

### 3.4 Revocation contract

Endpoint: `POST /api/v1/iroka/grants/{grant_id}/revoke`

Request:

```json
{
  "reason": "user_revoked",
  "requested_by": "uuid",
  "request_id": "uuid"
}
```

Response (202):

```json
{
  "grant_id": "uuid",
  "status": "revocation_pending",
  "revoked_at": null,
  "effective_at": "2026-12-12T18:02:00Z",
  "grant_version": 5,
  "request_id": "uuid"
}
```

Revocation semantics:
1. MYFIN atomically marks the grant revoked (or pending only where a durable distributed revocation barrier is required) and increments its version.
2. Authorization checks MUST deny new data reads, insight submissions and proposal submissions immediately after the authoritative revocation commit.
3. Active streams, subscriptions, delegated sessions and cached authorization decisions are terminated/invalidated. Maximum propagation target is 5 seconds; sensitive operations must use online grant validation and fail closed if validation is unavailable.
4. Pending, unapproved proposals created under the grant are cancelled or marked `consent_revoked`; they cannot be executed.
5. Already approved but not yet executed proposals are revalidated; if consent is required for execution and is revoked, execution is blocked and routed for explicit reauthorization.
6. Completed ledger transactions are not rolled back by consent revocation. Any correction follows normal MYFIN reversal/adjustment and approval policy.
7. MYFIN stops future data delivery to IROKA. IROKA acknowledges deletion/quarantine of cached derived personal data according to the agreed retention schedule and legal hold requirements; MYFIN records the acknowledgement.
8. Revocation is idempotent. Repeated requests return the current revoked state and do not restore access.
9. If IROKA is unavailable, MYFIN revocation remains effective locally; an outbox event retries delivery and access is still denied.

## 4. Core REST contracts

All schemas below are normative logical JSON shapes. UUID examples are illustrative. Implementations MUST reject unknown security-sensitive fields rather than silently interpreting them.

### 4.1 Create an analysis context

`POST /api/v1/iroka/contexts`

Required scopes: `accounts:summary.read` and whichever additional read scopes are requested.

Request:

```json
{
  "tenant_id": "uuid",
  "purpose": "cashflow_review",
  "resource_refs": [
    { "type": "account", "id": "uuid" },
    { "type": "budget", "id": "uuid" }
  ],
  "data_categories": ["account_summary", "transactions", "budgets"],
  "time_range": {
    "from": "2026-10-01T00:00:00Z",
    "to": "2026-12-12T00:00:00Z"
  },
  "locale": "en",
  "requested_ttl_seconds": 300
}
```

Response (201):

```json
{
  "context_id": "uuid",
  "tenant_id": "uuid",
  "grant_id": "uuid",
  "grant_version": 4,
  "purpose": "cashflow_review",
  "issued_at": "2026-12-12T18:00:00Z",
  "expires_at": "2026-12-12T18:05:00Z",
  "data": {
    "accounts": [
      {
        "account_id": "uuid",
        "display_name": "Operating account",
        "account_type": "bank",
        "currency": "ETB",
        "balance": { "amount": "125000.00", "currency": "ETB", "as_of": "2026-12-12T17:59:00Z" }
      }
    ],
    "transactions": [],
    "budgets": []
  },
  "provenance": {
    "source_system": "MYFIN",
    "source_snapshot_id": "uuid",
    "generated_at": "2026-12-12T18:00:00Z",
    "data_freshness": "current_snapshot"
  },
  "request_id": "uuid"
}
```

The response contains only authorized fields and rows. Large datasets use paginated context retrieval, never unbounded export. Context IDs are opaque, short-lived, tenant-bound and non-transferable.

### 4.2 Submit an insight

`POST /api/v1/iroka/insights`

Required scope: `insights:write`; associated read grants must still be active.

Request:

```json
{
  "tenant_id": "uuid",
  "context_id": "uuid",
  "insight_type": "cashflow_risk",
  "title": "Potential cash shortfall",
  "summary": "Projected cash may fall below the configured threshold.",
  "severity": "medium",
  "claims": [
    {
      "claim": "Projected minimum balance is below the configured threshold.",
      "classification": "estimate",
      "value": { "amount": "18000.00", "currency": "ETB" },
      "confidence": 0.82,
      "assumptions": ["No unrecorded inflows are included."],
      "source_refs": ["uuid"]
    }
  ],
  "model_provenance": {
    "provider": "configured_provider",
    "model_id": "model-version",
    "model_version": "1",
    "prompt_template_version": "cashflow-v1"
  },
  "valid_until": "2026-12-12T18:30:00Z"
}
```

Response (201):

```json
{
  "insight_id": "uuid",
  "status": "accepted",
  "created_at": "2026-12-12T18:01:00Z",
  "request_id": "uuid"
}
```

Insights are derived records with explicit provenance, not ledger facts. MYFIN may reject, expire, suppress or label an insight as unverified.

### 4.3 Create a governed action proposal

`POST /api/v1/iroka/proposals`

Required scope: `proposals:create`; active context and grant; idempotency key required.

Request:

```json
{
  "tenant_id": "uuid",
  "context_id": "uuid",
  "proposal_type": "transfer",
  "purpose": "move_funds_to_cover_operating_expense",
  "human_summary": "Propose transferring ETB 5,000 from reserve to operating.",
  "action": {
    "source_account_id": "uuid",
    "destination_account_id": "uuid",
    "amount": { "value": "5000.00", "currency": "ETB" },
    "execution_date": "2026-12-13"
  },
  "evidence": [
    { "type": "forecast", "ref_id": "uuid", "description": "Projected operating shortfall" }
  ],
  "risk": {
    "level": "medium",
    "reasons": ["Forecast-based recommendation"]
  },
  "expires_at": "2026-12-12T19:00:00Z",
  "requires_human_confirmation": true
}
```

Response (202):

```json
{
  "proposal_id": "uuid",
  "status": "pending_validation",
  "proposal_version": 1,
  "policy_decision": "not_yet_evaluated",
  "approval_workflow_id": null,
  "created_at": "2026-12-12T18:03:00Z",
  "expires_at": "2026-12-12T19:00:00Z",
  "request_id": "uuid"
}
```

MYFIN validates the action against its canonical command schema; it MUST NOT trust IROKA's risk rating, approval flag, account balance, identity, or policy evaluation. The proposal payload is immutable; amendments create a new proposal version or proposal.

### 4.4 Validate and execute a proposal

Validation: `POST /api/v1/proposals/{proposal_id}/validate`  
Execution: `POST /api/v1/proposals/{proposal_id}/execute`

Validation response (200):

```json
{
  "proposal_id": "uuid",
  "status": "awaiting_approval",
  "validation": {
    "valid": true,
    "policy_version": "org-policy-12",
    "checks": [
      { "code": "ACCOUNT_ACTIVE", "result": "passed" },
      { "code": "SUFFICIENT_FUNDS", "result": "passed" },
      { "code": "APPROVAL_REQUIRED", "result": "required" }
    ]
  },
  "approval_workflow_id": "uuid",
  "validated_at": "2026-12-12T18:04:00Z",
  "expires_at": "2026-12-12T18:10:00Z"
}
```

Execution request:

```json
{
  "tenant_id": "uuid",
  "proposal_version": 1,
  "approval_reference": "uuid",
  "confirmation": {
    "confirmed_by": "uuid",
    "confirmed_at": "2026-12-12T18:08:00Z",
    "confirmation_method": "step_up_auth"
  }
}
```

Execution response (202):

```json
{
  "proposal_id": "uuid",
  "status": "execution_accepted",
  "execution_id": "uuid",
  "transaction_id": null,
  "ledger_posting_id": null,
  "accepted_at": "2026-12-12T18:08:01Z",
  "request_id": "uuid"
}
```

Final execution status is retrieved from `GET /api/v1/proposals/{proposal_id}`. Only MYFIN's transaction service can create the transaction and post balanced journals. Approval is performed by authorized human/policy actors through MYFIN approval APIs, never by IROKA. Revalidation immediately before execution is mandatory, including grant status, account status, limits, available funds, duplicate detection, policy version, approval validity and proposal expiry.

### 4.5 Read proposal status

`GET /api/v1/proposals/{proposal_id}`

Response (200):

```json
{
  "proposal_id": "uuid",
  "tenant_id": "uuid",
  "status": "completed",
  "proposal_version": 1,
  "execution_id": "uuid",
  "transaction_id": "uuid",
  "ledger_posting_id": "uuid",
  "completed_at": "2026-12-12T18:08:03Z",
  "failure": null,
  "request_id": "uuid"
}
```

Visibility is restricted to the creator, authorized approvers and permitted organization roles. IROKA cannot query arbitrary proposal IDs.

## 5. Standard error contract

All non-2xx responses use:

```json
{
  "error": {
    "code": "CONSENT_REVOKED",
    "message": "The authorization grant is no longer active.",
    "category": "authorization",
    "retryable": false,
    "details": [],
    "request_id": "uuid"
  }
}
```

Stable codes include:

| HTTP | Code | Meaning | Retry guidance |
|---:|---|---|---|
| 400 | `VALIDATION_FAILED` | Invalid schema or business input | Correct request; do not retry unchanged |
| 401 | `INVALID_TOKEN` | Missing/invalid/expired token | Re-authenticate; never replay old token |
| 403 | `INSUFFICIENT_SCOPE` | Required scope absent | Obtain explicit grant; no automatic escalation |
| 403 | `CONSENT_REVOKED` | Grant revoked/expired/version mismatch | Stop processing; re-consent only by user |
| 404 | `RESOURCE_NOT_FOUND` | Missing or intentionally concealed resource | Do not enumerate IDs |
| 409 | `IDEMPOTENCY_CONFLICT` | Same key with different request hash | New key only for a genuinely new intent |
| 409 | `STATE_CONFLICT` | Resource/proposal version changed | Fetch latest state and re-evaluate |
| 409 | `DUPLICATE_OPERATION` | Equivalent operation already accepted | Return existing operation reference |
| 422 | `POLICY_DENIED` | MYFIN policy rejects action | No retry unless relevant state/policy changes |
| 422 | `APPROVAL_REQUIRED` | Human approval is required | Route through MYFIN approval workflow |
| 422 | `PROPOSAL_EXPIRED` | Proposal expired | Create a new proposal after revalidation |
| 429 | `RATE_LIMITED` | Quota/rate limit exceeded | Retry after `Retry-After` with jitter |
| 503 | `AUTHZ_UNAVAILABLE` | Authorization service unavailable | Fail closed; bounded retry |
| 503 | `DEPENDENCY_UNAVAILABLE` | Required dependency unavailable | Retry only idempotently with backoff |
| 500 | `INTERNAL_ERROR` | Unexpected server failure | Retry only with same idempotency key; investigate |

Error messages MUST NOT expose secrets, account existence across tenants, internal SQL, stack traces, prompts, provider credentials or sensitive policy internals.

## 6. Idempotency and concurrency

1. `Idempotency-Key` is mandatory for proposal creation, proposal execution, grant revocation and any state-changing integration command.
2. Key format: UUID or at least 128 bits of cryptographically secure randomness; maximum 128 characters.
3. Scope key uniqueness by `tenant_id + authenticated principal/client_id + HTTP method + normalized route`.
4. Persist the key, canonical request hash, operation ID, response status/body and retention expiry atomically with operation acceptance.
5. Same key + same canonical payload returns the original operation/result; it MUST NOT create a second transaction.
6. Same key + different payload returns `409 IDEMPOTENCY_CONFLICT`.
7. Concurrent duplicates serialize on the idempotency record; one request wins and others receive the same operation reference or a retryable in-progress response.
8. Keep financial operation keys at least as long as the associated transaction/audit retention requirement; never expire a key while a retry could create a duplicate financial effect.
9. Use database uniqueness constraints and transaction boundaries; cache-only deduplication is insufficient.
10. Use optimistic concurrency (`If-Match` or explicit `proposal_version`) for proposal state transitions. State transitions are monotonic and validated by MYFIN.
11. Event consumers deduplicate by CloudEvents `source + id` and maintain an inbox/processed-event record transactionally with side effects.
12. External provider calls use a stable provider idempotency key where supported. If provider outcome is unknown, reconcile status before retrying.

## 7. Event contract

### 7.1 Envelope

Use CloudEvents 1.0 JSON. Required attributes: `specversion`, `id`, `source`, `type`, `subject`, `time`, `datacontenttype`, `tenantid`, `correlationid`, `schema_version`. Events contain identifiers and minimal metadata, not unnecessary financial PII.

```json
{
  "specversion": "1.0",
  "id": "uuid",
  "source": "urn:myfin:accounting",
  "type": "com.myfin.proposal.status-changed.v1",
  "subject": "proposals/uuid",
  "time": "2026-12-12T18:04:00Z",
  "datacontenttype": "application/json",
  "tenantid": "uuid",
  "correlationid": "uuid",
  "causationid": "uuid",
  "schema_version": "1.0.0",
  "data": {
    "proposal_id": "uuid",
    "proposal_version": 1,
    "status": "awaiting_approval",
    "occurred_at": "2026-12-12T18:04:00Z"
  }
}
```

### 7.2 Event registry

| Event type | Producer | Minimum data | IROKA handling |
|---|---|---|---|
| `com.myfin.grant.issued.v1` | Identity/Consent | grant ID, subject/client IDs, scopes, version, expiry | Activate only after grant validation |
| `com.myfin.grant.updated.v1` | Identity/Consent | grant ID, changed scope/resource summary, version | Recompute permitted context; invalidate old context |
| `com.myfin.grant.revoked.v1` | Identity/Consent | grant ID, version, effective time, reason code | Immediately stop work; purge/quarantine scoped cache; acknowledge |
| `com.myfin.account.changed.v1` | Accounts | account ID, version, change category | Invalidate stale account context |
| `com.myfin.transaction.posted.v1` | Transactions | transaction ID, account refs, currency, amount only if permitted, posting time | Update authorized analysis; never treat event as write command |
| `com.myfin.ledger.period-closed.v1` | Accounting | entity ID, period, ledger version | Mark historical snapshots immutable |
| `com.myfin.proposal.created.v1` | Proposals | proposal ID, creator, type, version, expiry | Track pending proposal |
| `com.myfin.proposal.validated.v1` | Proposals | proposal ID, result, policy version, required approvals | Display MYFIN decision as authoritative |
| `com.myfin.proposal.status-changed.v1` | Proposals | proposal ID, previous/new status, version | Update workflow state |
| `com.myfin.approval.completed.v1` | Approvals | workflow ID, decision, approver reference, policy version | Refrain from execution; MYFIN executes |
| `com.myfin.execution.completed.v1` | Transactions | execution ID, transaction/posting refs, result | Reconcile displayed result against MYFIN |
| `com.myfin.execution.failed.v1` | Transactions | execution ID, safe failure code, retryability | Surface safe failure; no blind retry |
| `com.myfin.integration.disabled.v1` | Integrations | integration ID, status, version | Stop connector jobs and invalidate tokens |

### 7.3 Delivery guarantees

- Use transactional outbox: write domain state and outbox event in the same MYFIN database transaction.
- Delivery is at-least-once; consumers MUST be idempotent. Do not claim exactly-once delivery across systems.
- Events are ordered per aggregate where ordering matters, using aggregate ID and monotonically increasing aggregate version. Global ordering is not guaranteed.
- Consumers reject stale versions, detect gaps and fetch canonical state from MYFIN where necessary.
- Use bounded exponential backoff with jitter, dead-letter quarantine and operator-visible replay. Replays preserve original event ID and include replay metadata outside immutable event data.
- A consumer acknowledgement means durable receipt/processing according to its contract, not that an external side effect succeeded.
- Event payloads are not commands. Any action requires a separately authorized API request.
- Schema evolution is additive within a major event version. Breaking changes create a new event type version; consumers must tolerate unknown optional fields.
- Event retention, replay windows and deletion obligations are configured per data classification and legal requirement.

### 7.4 Revocation event acknowledgement

IROKA emits `com.iroka.grant.revocation-acknowledged.v1` with grant ID, grant version, received time, cache purge/quarantine result, active-job cancellation result and retained-data exception references. MYFIN records this acknowledgement. Failure to acknowledge never reactivates the grant.

## 8. State machines

### 8.1 Proposal states

`pending_validation → rejected | expired | awaiting_approval | ready_to_execute → execution_accepted → executing → completed | failed | outcome_unknown`

- `rejected`, `expired`, `completed` are terminal.
- `outcome_unknown` requires reconciliation; it MUST NOT be blindly re-executed.
- `awaiting_approval` transitions only through MYFIN approval workflow.
- Any material change to action, amount, accounts, beneficiary or execution date creates a new proposal version and invalidates prior approvals.
- A proposal cannot execute if its grant is revoked, expired, or no longer covers the action.

### 8.2 Grant states

`active → expired | revoked | suspended`

No transition from revoked/expired back to active. New consent creates a new grant ID (or explicitly versioned replacement grant) and fresh authorization.

## 9. Failure handling and resilience

| Failure | Required behavior |
|---|---|
| MYFIN authorization unavailable | Fail closed for sensitive reads/writes; no cached allow decision |
| IROKA unavailable | MYFIN core finance continues normally; queue noncritical insight jobs only within consent/retention limits |
| Event broker unavailable | Commit MYFIN business transaction and outbox row atomically; publish later |
| Duplicate request/event | Return original result or acknowledge duplicate without repeated side effect |
| Timeout after execution request | Return/retain operation reference; query status/reconcile before any retry |
| Partial provider failure | Mark workflow partial/unknown; compensate only through explicit MYFIN reversal workflow |
| Stale context/snapshot | Reject or require refresh; never infer current balance from stale data |
| Consent revoked during analysis | Cancel job, discard output not yet committed, prevent further reads and proposal creation |
| Approval service unavailable | Keep proposal pending; do not bypass or auto-approve |
| Malformed/poison event | Quarantine with safe diagnostic; alert; do not infinite-retry |
| Rate/quota exhaustion | Backpressure and return stable retry guidance; preserve user-visible core finance functions |

Retry policy: bounded exponential backoff with jitter (for example 1s, 2s, 4s, 8s, capped at 60s), respect `Retry-After`, impose an overall deadline, and retry only transient failures. Never retry 4xx policy/consent failures unchanged. Circuit breakers prevent dependency cascades. Reconciliation jobs resolve ambiguous outcomes against MYFIN's authoritative transaction status.

## 10. Security, privacy and audit requirements

- TLS in transit; encryption at rest; managed key rotation and separation of duties for key access.
- Store service credentials in a secrets manager; no secrets in source control, event payloads, logs, prompts or analytics.
- Validate token signature, issuer, audience, expiry, not-before, client, grant ID/version, tenant membership and required scope on every sensitive request.
- Enforce tenant/resource authorization server-side for every object lookup to prevent IDOR and confused-deputy vulnerabilities.
- Use allowlisted data projections; redact account identifiers and personal data unless strictly required.
- Treat user content, imported documents, transactions, event text and external connector responses as untrusted data. Prompt injection must not modify tool permissions, reveal other tenants' data or override MYFIN policy.
- IROKA tools are capability-allowlisted. Model output is untrusted; parse against strict schemas and validate every proposal in MYFIN.
- Audit grant creation/change/revocation, context access, insight creation, proposal creation, validation, approval, execution, denial and data deletion acknowledgement.
- Audit record fields: event ID, timestamp, tenant, actor, client, grant/version, scopes used, resource references, action, decision, policy version, correlation ID, request ID, result and safe reason code. Never log bearer tokens or full sensitive payloads.
- Audit records are append-only/tamper-evident under MYFIN retention policy.
- Separate operational telemetry from financial content. Use data minimization and access controls on traces.
- Define data retention, residency, deletion, legal hold and model-provider processing terms before production use. No training on customer financial data by default; any exception requires explicit, informed opt-in and contractual controls.

## 11. Observability and service objectives

Every request/event/job must be traceable end-to-end using request, correlation, causation and operation IDs. Metrics include authorization denials, revoked-grant propagation latency, proposal lifecycle duration, duplicate suppression, event lag, dead-letter volume, unknown execution outcomes, provider errors and context freshness. Logs must be structured and redact secrets/PII.

Initial engineering targets (to be validated during A2/A3, not production guarantees):
- Revocation enforcement: immediate at MYFIN authorization commit; event propagation target ≤5 seconds.
- No duplicate financial effect under concurrent duplicate API requests or event delivery.
- All unknown execution outcomes reconciled before retry.
- Core MYFIN accounting and transaction functions remain available when IROKA is offline.
- No cross-tenant data access in positive or negative authorization tests.

## 12. Acceptance criteria and test matrix

A3 is not complete until automated tests demonstrate:

1. Valid grant permits only declared scopes/resources; absent scope is denied.
2. Expired, revoked, suspended and stale-version grants are denied on the next sensitive request.
3. Revocation cancels active work, invalidates contexts, blocks pending proposals and records IROKA acknowledgement; outage does not restore access.
4. Cross-tenant ID substitution is denied for contexts, accounts, proposals and events.
5. IROKA cannot call ledger-write, balance-write, approval-write or identity-admin capabilities.
6. Proposal submission does not post a transaction or journal.
7. Approval by an unauthorized actor is rejected; separation-of-duties and delegation expiry are enforced.
8. Execution revalidates balance, account status, limits, grant, policy, approval and proposal version.
9. Repeated same-key requests return the same operation and create at most one financial effect.
10. Same key with different payload returns `IDEMPOTENCY_CONFLICT`.
11. Concurrent duplicate requests and reordered/duplicated events do not duplicate side effects.
12. Outbox publication survives broker outage; dead-letter replay is observable and idempotent.
13. Timeout after accepted execution resolves by status reconciliation, not blind re-execution.
14. Stale snapshots are identified; estimates are labelled; source provenance is retained.
15. Prompt-injection, malformed model output and malicious event content cannot expand permissions or cross tenant boundaries.
16. Logs and telemetry contain no bearer tokens, secrets or unnecessary financial PII.
17. IROKA outage does not impair MYFIN ledger integrity, posting controls or ordinary core finance workflows.
18. API and event schemas are contract-tested for backward compatibility and documented version changes.

Evidence must be tied to exact commit SHA, test command/workflow run, complete job logs, and artifact/check results. Any failure is repaired on a new SHA and the full relevant gate is rerun.

## 13. A2 reconciliation checklist

Before treating this contract as implementation-ready, inspect the repository and record:
- Existing authentication provider, token format, session model and tenant membership enforcement.
- Existing API route conventions, request validation, error envelope, rate limiting and versioning.
- Existing IROKA service, connector, prompt/tool registry, provider adapter and consent records.
- Existing transaction/ledger service, approval workflow, idempotency store and audit implementation.
- Existing event broker, outbox/inbox, queue retry/dead-letter and schema registry (if any).
- Existing encryption/key management, secret handling, retention and deletion behavior.
- Existing tests, CI workflows, migrations and deployment constraints.

For every item, record actual path/symbol, current behavior, gap, migration impact, test evidence and owner. Do not assume a capability exists because it is specified here.

## 14. Open decisions for A1 review

The following require explicit architecture/legal/product review before freeze:
- Final OAuth/OIDC profile, token lifetime, client authentication and key-rotation mechanics.
- Exact event transport and broker selection compatible with current infrastructure and free-tier constraints.
- Jurisdiction-specific financial data retention, residency and deletion/legal-hold requirements.
- Exact retention windows for idempotency records, events, contexts, insights and model-provider traces.
- Whether any proposal classes may be configured as low-risk recurring actions; default remains explicit MYFIN policy + user authorization, with no IROKA autonomous posting.
- Formal SLOs, revocation latency measurement and disaster-recovery targets.

## 15. Freeze conditions

This document remains Draft v0.1 until:
1. A2 read-only repository reconciliation identifies existing implementations and incompatibilities.
2. API schemas and event registry are reviewed against MYFIN's actual module boundaries and IROKA's actual capabilities.
3. Security/privacy review validates scopes, revocation, tenant isolation, data minimization and audit requirements.
4. Open decisions are resolved or explicitly recorded as deferred with owners.
5. User explicitly approves A1 freeze.

A1 approval does not authorize implementation, merging or production deployment.
