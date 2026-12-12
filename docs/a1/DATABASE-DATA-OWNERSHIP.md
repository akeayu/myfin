# MYFIN Database and Data Ownership Specification

**Document ID:** A1-DB-001  
**Version:** 0.1  
**Status:** Draft — architecture and security review required  
**Database direction:** PostgreSQL primary target; MySQL compatibility only where tested  
**Companion documents:** [Master blueprint](MASTER-BLUEPRINT.md), [Module inventory](MODULE-INVENTORY.md)

> This is a logical target specification. It does not describe or assert the schema currently present in the repository. A2 must inspect existing migrations, ORM models, constraints, encryption and tests before any migration is proposed.

## 1. Objectives

The database architecture must provide:
- Strong transactional integrity for financial posting.
- Tenant and legal-entity isolation.
- Immutable posted accounting history through ordinary application paths.
- Idempotent transaction processing and safe retries.
- Auditable offline synchronization.
- Multi-currency and historical FX reproducibility.
- Explicit data ownership and controlled cross-module access.
- Encryption, backup, retention and migration portability.
- Observable, testable behavior under concurrency and failure.

## 2. Database strategy

### 2.1 Initial target
Use PostgreSQL as the preferred production relational engine. Keep the domain and migration approach portable where practical, but do not claim MySQL compatibility until migrations, constraints, locking behavior, JSON usage, indexes, isolation and integration tests pass on supported MySQL versions.

The initial deployment may use one relational database and one modular-monolith deployment. Logical schemas or table prefixes may be used to communicate ownership; they do not replace service-level authorization.

### 2.2 Data access rules
- Only the owning module's repository/service may mutate its authoritative tables.
- Cross-module reads use explicit query contracts or maintained read models.
- No controller, client or AI agent receives direct database credentials.
- Background jobs use service identities and re-check tenant scope and authorization context.
- Database constraints enforce critical invariants where feasible in addition to application validation.
- Database superuser access is break-glass only, monitored and audited.

## 3. Tenant and organization hierarchy

Proposed logical hierarchy:

```text
Platform
  └── Tenant
       ├── Organization
       │    ├── Legal Entity
       │    │    ├── Branch / Location
       │    │    └── Accounting Book / Period
       │    └── Workspace
       ├── Memberships and Roles
       └── Tenant Policies and Configuration
```

A tenant is the isolation and subscription boundary. An organization is an operating/business grouping. A legal entity is the accounting and statutory reporting boundary. A branch is an operational location and must not be assumed to be a separate legal entity.

Personal users may begin with a personal tenant/workspace and later join or create business tenants without merging ownership or permissions implicitly.

### 3.1 Required identifiers
- Use stable, non-reused identifiers for tenants, organizations, legal entities, users and financial records.
- Every tenant-owned row includes a tenant key.
- Legal-entity-owned financial records include a legal entity key.
- Composite foreign keys or equivalent constraints should prevent cross-tenant references.
- Public identifiers must not expose sequential database keys where that creates enumeration risk.
- Tenant context is derived from authenticated membership and policy, never trusted from a client-supplied tenant ID alone.

### 3.2 Isolation enforcement
Apply tenant checks at:
1. API and application service boundary.
2. Domain repository/query boundary.
3. Database row-level security or equivalent defense-in-depth where practical.
4. Background jobs and scheduled workflows.
5. Search indexes, caches, exports and analytics.
6. Document/object storage paths and access tokens.
7. IROKA retrieval and tool execution.

Negative tests must attempt cross-tenant access through every path, including guessed IDs, exports, async jobs and AI retrieval.

## 4. Logical data domains

| Domain | Representative records | Authoritative owner |
|---|---|---|
| Identity | users, credentials, MFA factors, sessions, devices | Identity |
| Organization | tenants, organizations, legal entities, branches, memberships | Organization |
| Authorization | roles, permissions, grants, policies, delegations | Authorization |
| Configuration | settings, jurisdiction packs, config versions | Configuration |
| Accounting | chart accounts, journals, journal lines, periods, reversals | General Ledger |
| Transaction | transaction intents, state transitions, idempotency records | Transaction |
| Accounts | account metadata, ownership and account status | Account |
| Reconciliation | statement batches, lines, matches and exceptions | Reconciliation |
| Currency | currencies, FX sources, rates and valuation snapshots | Currency |
| Workflow | definitions, instances, tasks, approvals and decisions | Workflow |
| Documents | metadata, versions, checksums, retention and grants | Document |
| Integration | provider connections, consents, external references and sync cursors | Connectivity modules |
| IROKA | AI sessions, consent grants, tool traces, proposals and evaluations | AI Governance |
| Audit | security, admin, financial and data-access evidence | Audit |

These are logical ownership domains. Physical schema names and table layout are determined after A2.

## 5. Financial data model

### 5.1 Chart of accounts
A chart-of-accounts record is scoped to a legal entity or explicitly shared chart template. Account codes must be unique within the defined scope. Account type, normal balance, currency policy, posting eligibility and active dates are explicit.

### 5.2 Journal
A journal header should include:
- Journal ID and tenant/legal entity IDs.
- Accounting period and posting date.
- Transaction/source reference and source type.
- Journal currency and functional/accounting currency policy.
- Status: draft, pending approval, posted, reversed or voided (void only before posting).
- Idempotency key/scope where generated by a command.
- Actor/service principal and authorization reference.
- Creation, approval and posting timestamps.
- Reversal linkage and correction reason.
- Correlation ID and schema/version metadata.

Journal lines should include:
- Journal ID, line number and chart-of-account ID.
- Debit and credit amounts in defined currency precision.
- Transaction currency, accounting currency and FX-rate reference where applicable.
- Optional customer, supplier, project, cost center, branch or other dimension references.
- Description and source provenance.

### 5.3 Ledger invariants
For each posted journal:
- Total debit equals total credit in accounting currency.
- At least two valid lines exist unless a formally reviewed specialized posting model defines otherwise.
- Amounts use currency-specific precision and cannot be NaN, infinite or negative in debit/credit columns.
- A line cannot contain both a positive debit and positive credit.
- All referenced accounts belong to the same permitted tenant/legal-entity scope.
- The posting period is open and the actor is authorized.
- FX rate, rate source and effective timestamp are retained when conversion is involved.
- Posting and all related state transitions commit atomically.

Posted journal headers and lines are immutable through normal application operations. Reversals and adjustments create new linked records. Database permissions and application paths must prevent ordinary update/delete of posted entries.

## 6. Transaction lifecycle and idempotency

A transaction is a business command/lifecycle record, not itself the ledger. Proposed states:

```text
draft
  -> pending_authorization
  -> authorized
  -> pending_execution
  -> executed
  -> pending_posting
  -> posted
  -> reconciled

Alternative terminal/exception states:
rejected | cancelled | expired | failed | reversed | reconciliation_required
```

The exact state graph is operation-specific. A transfer may have provider acceptance, settlement and reconciliation states distinct from the accounting posting state. A user interface must not equate provider initiation with settlement or ledger posting.

### 6.1 Idempotency
- Every externally retryable financial command carries an idempotency key.
- Uniqueness scope includes tenant, operation type and authenticated principal or client identity as appropriate.
- Persist request fingerprint, status and original outcome.
- Reuse of a key with a different payload is rejected.
- Concurrent duplicate requests resolve to one logical operation.
- Provider idempotency keys are mapped and retained separately from MYFIN command keys.
- Retry and timeout recovery must query existing state before issuing a new external side effect.

## 7. Offline synchronization

Local storage is an encrypted replica/outbox, not an authority for posted balances.

Each queued operation should carry:
- Globally unique operation ID.
- Tenant and legal-entity context captured at creation.
- Authenticated actor/device reference.
- Operation type and versioned payload.
- Idempotency key.
- Client creation timestamp and local sequence.
- Last known server version/ETag where applicable.
- Required attachment references and integrity hashes.
- Sync attempts and last error classification.

Server-side processing revalidates current membership, authorization, consent, spending limits, account state, available funds, accounting period and duplicate state. A permission revoked while offline must cause rejection or reauthorization, not implicit acceptance.

Proposed sync states: local_draft, queued, submitted, accepted, rejected, conflict, posted, settled, reconciliation_required. The UI must distinguish each state and explain why a command is pending or rejected.

No financial record may use silent last-write-wins conflict resolution. Non-financial preferences may use a documented merge policy.

## 8. Multi-currency and valuation

- Store ISO currency code or governed currency identifier with every amount.
- Define precision and rounding mode per currency and operation.
- Preserve transaction currency and accounting/functional currency amounts.
- Retain FX rate, source/provider, quote timestamp, effective date and rate version.
- Separate booked FX from current market valuation.
- Do not rewrite historical booked amounts when market rates change.
- Define realized and unrealized gain/loss treatment in accounting policy.
- Store timezone-aware timestamps in UTC; apply organization/user timezone for presentation and period boundaries.
- Historical reports must be reproducible using the original rate and rule versions.

## 9. Audit and event records

Audit records should capture actor/service principal, tenant, legal entity, action, resource, outcome, timestamp, correlation ID, source channel, authorization decision reference and relevant before/after hashes or redacted change summaries.

Sensitive secrets, passwords, access tokens, full payment credentials and unnecessary personal data must never be written to logs.

For reliable cross-module events, use a transactional outbox or equivalent durable pattern. Events are versioned, carry tenant context and unique event IDs, and are consumed idempotently. Delivery is at-least-once unless a specific stronger guarantee is proven; consumers must tolerate duplicates.

Audit retention and tamper-evidence strategy must be defined alongside backup and legal retention requirements. “Immutable” must be backed by enforceable storage and access controls, not just a UI convention.

## 10. IROKA data boundary

IROKA does not receive broad database access. It receives scoped API tools and permission-filtered retrieval.

Persist, where appropriate:
- User/organization consent grant, purpose, scopes, expiry and revocation.
- AI session and model/provider/version identifiers.
- Tool invocation and authorization decision references.
- Data-source references and freshness metadata.
- Proposal payload, validation outcome and approval linkage.
- Model output classification: fact, calculation, estimate, forecast or recommendation.
- Prompt-injection and policy-violation signals.
- Retention/deletion status.

At execution time MYFIN independently revalidates the human actor, active consent, tool scope, tenant, approval requirements, limits and transaction idempotency. An AI proposal is not a financial instruction until accepted through MYFIN's normal workflow.

## 11. Encryption, keys and secrets

- TLS for network communication.
- Encryption at rest for database volumes, backups and object storage.
- Field-level encryption or tokenization for selected highly sensitive values.
- Key management separated from application data; rotation and recovery procedures documented.
- Mobile secrets stored using platform secure storage; encryption keys are not hard-coded.
- Provider credentials held in a secret-management boundary and never returned to clients.
- Key loss/recovery scenarios tested; encryption must not make lawful recovery impossible.
- Development fixtures contain synthetic data only.

Specific algorithms, key hierarchy and rotation intervals require a security design review and must reflect supported platform capabilities.

## 12. Retention, privacy and deletion

Data classes require explicit retention schedules:
- Financial books and statutory evidence.
- Identity and authentication records.
- Security and privileged-access audit.
- Documents and contracts.
- AI conversations and derived artifacts.
- Operational telemetry.
- Integration consent and provider event records.

User deletion and export workflows must honor legal financial retention, litigation holds and jurisdictional requirements. Where deletion is not lawful, restrict access and retain only required records under documented policy. Data minimization applies to AI prompts, logs, analytics and support access.

## 13. Backup, recovery and migration

- Encrypted, versioned backups with integrity verification.
- Point-in-time recovery capability where supported by chosen infrastructure.
- Separate backup access controls and credentials.
- Documented RPO/RTO derived from business impact analysis.
- Regular restore exercises, not merely backup-success checks.
- Reconciliation and ledger invariant checks after restore.
- Schema migrations are versioned, reviewed and tested against production-like data volumes.
- Destructive migrations require backup/rollback strategy and explicit release approval.
- Migration imports stage, validate, deduplicate and reconcile before authoritative posting.
- Historical financial records and source provenance are preserved.

## 14. Indexing and performance

Candidate index patterns include tenant + entity + date, tenant + account + status, journal + line, source reference, idempotency scope, provider reference and event delivery state. Actual indexes must follow query plans and measured workloads.

Partitioning, read replicas, materialized views and archival are introduced only after profiling. Financial posting remains strongly consistent; reporting projections may be eventually consistent but must expose freshness and reconciliation status.

## 15. PostgreSQL and MySQL compatibility policy

PostgreSQL is the primary design target. Compatibility with MySQL is a separately tested capability, not an assumption. Review:
- Transaction isolation and locking semantics.
- Numeric precision and rounding behavior.
- Partial/functional indexes and constraint support.
- JSON operators and generated columns.
- Foreign-key and check-constraint behavior.
- Migration syntax and online migration strategy.
- Timestamp/timezone semantics.
- Upsert and conflict behavior.
- Row-level security or equivalent tenant isolation.

If a feature cannot be implemented safely and consistently across engines, document the supported-engine boundary rather than weakening financial guarantees.

## 16. Required data-model diagrams

### 16.1 Tenant and financial ownership (logical)

```mermaid
erDiagram
  TENANT ||--o{ ORGANIZATION : contains
  ORGANIZATION ||--o{ LEGAL_ENTITY : operates
  LEGAL_ENTITY ||--o{ ACCOUNTING_PERIOD : defines
  LEGAL_ENTITY ||--o{ CHART_OF_ACCOUNTS : owns
  CHART_OF_ACCOUNTS ||--o{ GL_ACCOUNT : contains
  LEGAL_ENTITY ||--o{ JOURNAL : records
  JOURNAL ||--|{ JOURNAL_LINE : contains
  GL_ACCOUNT ||--o{ JOURNAL_LINE : classifies
  TENANT ||--o{ MEMBERSHIP : grants
  USER ||--o{ MEMBERSHIP : joins
```

### 16.2 Posting lifecycle (logical)

```mermaid
flowchart TD
  A[Client command] --> B[Authenticate actor and tenant]
  B --> C[Authorize and validate policy]
  C --> D[Check idempotency]
  D --> E[Create or advance transaction]
  E --> F[Ledger posting boundary]
  F --> G{Balanced and period open?}
  G -- No --> H[Reject with audit evidence]
  G -- Yes --> I[Atomic journal and outbox commit]
  I --> J[Publish events and update projections]
  J --> K[Reconciliation and reporting]
```

## 17. Required acceptance tests

### Tenant isolation
- Cross-tenant IDs cannot read or mutate records.
- Background jobs cannot escape captured tenant scope.
- Search, exports, document links and IROKA retrieval enforce the same policy.
- Cross-entity consolidation is possible only through explicit group permissions.

### Ledger integrity
- Unbalanced journals cannot post.
- Concurrent duplicate commands create one posting.
- Posted journal mutation is denied.
- Reversal creates linked correcting entries.
- Closed periods reject ordinary posting.
- FX history reproduces historical reports.

### Offline sync
- Replayed operation IDs do not duplicate transactions.
- Revoked membership or permission prevents offline queued posting.
- Concurrent conflicting updates surface an explicit conflict.
- Client never displays queued or provider-initiated as posted/settled.

### Recovery
- Restored database passes integrity and ledger checks.
- Outbox replay is idempotent.
- Provider side effects are reconciled without duplicate payment initiation.
- Backup restore meets the approved RPO/RTO.

### IROKA
- Retrieval is permission- and tenant-filtered.
- Revoked consent blocks subsequent tool use.
- Model output cannot directly post or approve.
- Prompt injection cannot expand scopes or expose unrelated tenant data.
- Proposals are revalidated at execution time.

## 18. A2 evidence required before implementation

A2 must inventory:
- Existing migrations and actual table definitions.
- ORM models, repositories and transaction services.
- Existing encrypted local database and key-management approach.
- Current ledger, account and transaction invariants.
- Tenant model and authorization enforcement.
- IROKA schemas, APIs, consent and tool contracts.
- Offline queue and replay implementation.
- Existing tests and CI workflows.
- Production engine/version assumptions and migration compatibility.

A2 produces a gap matrix: existing and verified, existing but deficient, absent, or unknown. No schema rewrite should be proposed until this evidence is available.

## 19. Open decisions for formal review

- Tenant boundary: whether a personal account maps to a dedicated tenant or a personal organization within a tenant.
- Multi-entity chart-of-accounts sharing and consolidation mapping.
- Functional currency policy and treatment of FX differences.
- Exact journal/transaction state machines by operation type.
- RPO/RTO and retention values by data class and jurisdiction.
- Physical schema strategy and use of PostgreSQL row-level security.
- Event bus/outbox implementation compatible with zero-paid development.
- Supported MySQL version and explicit compatibility scope.
- Local encrypted database engine and cross-platform migration approach.

**Status:** Draft v0.1. These decisions require architecture, accounting, security and repository evidence before A1 freeze.
