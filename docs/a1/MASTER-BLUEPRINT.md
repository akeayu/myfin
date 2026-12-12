# MYFIN Master Product Blueprint

**Document ID:** A1-MASTER-001  
**Version:** 0.1  
**Status:** Draft — review required; not frozen  
**Date:** 2026-12-12

## 1. Vision

MYFIN is a unified, global-ready financial and business platform for individuals, SMBs and larger organizations. It combines personal finance, double-entry accounting, payments connectivity, business operations, wealth tools, analytics and governed AI under one coherent product identity.

**MYFIN** is the financial platform and system of record. **IROKA** is its integrated intelligence identity. Product modules share common identity, authorization, audit, data-governance and design foundations.

Ethiopia is the first localization priority. The platform is designed for additional jurisdictions through versioned localization and compliance packs rather than hard-coded country assumptions.

## 2. Product outcomes

- Give individuals a consolidated, understandable view of accounts, income, spending, savings, debt and wealth.
- Give businesses reliable accounting, cash management, invoicing, procurement, payroll, inventory and operational workflows.
- Give enterprises multi-entity governance, delegated administration, approvals, consolidation and auditability.
- Connect external banks, payment systems and financial providers through replaceable, consent-based adapters.
- Provide IROKA-assisted analysis, forecasting and workflow proposals without transferring financial authority to AI.
- Provide consistent Android and web experiences first, with iOS and desktop expansion through shared contracts and design language.

## 3. Customer segments

### 3.1 Individuals
Accounts and transactions; income and expenses; budgets and goals; savings; debt and liabilities; net worth; investments and digital-asset tracking; personal reports; financial planning and IROKA assistance.

### 3.2 Small and medium businesses
Double-entry accounting; chart of accounts; GL; AP/AR; invoices and receipts; purchasing; inventory costing; payroll; tax records; bank reconciliation; cash-flow management; project costing and business analytics.

### 3.3 Enterprises
Multi-entity and multi-branch structures; delegated administration; separation of duties; policy-driven approvals; consolidated financial reporting; enterprise integrations; workforce and project management; compliance evidence; operational observability and disaster recovery.

Capabilities are activated by readiness and entitlements. A segment label does not automatically confer a permission.

## 4. Product principles

1. **Financial correctness before feature breadth.** Posted money movements must be balanced, traceable, authorized and idempotent.
2. **Backend authority.** Server-side authorization and validated posting are authoritative.
3. **Tenant isolation by default.** Every tenant-owned operation carries an explicit, verified tenant context.
4. **Least privilege.** Users, administrators, integrations and AI agents receive only the scopes needed.
5. **Human control for consequential operations.** Payment execution, credit decisions and other high-impact actions require applicable human authorization.
6. **Explainability.** Reports and AI insights identify source data, freshness, assumptions and estimates.
7. **Offline honesty.** Locally queued operations are not represented as settled or posted.
8. **Provider independence.** Banking, payment, model and messaging vendors are adapters, not core domain authorities.
9. **Accessibility and localization.** Amharic and English are initial locales; date, number, currency, calendar and jurisdiction rules are explicit.
10. **Cost discipline.** Development uses open-source and free-tier components where feasible; no paid service is activated without separate approval.

## 5. Product identity and experiences

- MYFIN: central financial platform.
- IROKA: governed AI and intelligence identity.
- MYFIN Personal: individual finance.
- MYFIN Business: business finance and operations.
- MYFIN Enterprise: enterprise governance and multi-entity finance.
- MYFIN Intelligence: analytics and insights.
- MYFIN Connect: banking, payments and external integrations.
- MYFIN Developer: APIs, SDKs and developer services.

These are product experiences and capability groupings, not a commitment to deploy separate backend services.

## 6. Functional capability domains

### Platform foundation
Identity; MFA and recovery; organizations and tenancy; authorization and policy; subscriptions and entitlements; configuration; audit; notifications; workflow; document management; search; localization; feature management; support and administration.

### Financial core
Chart of accounts; general ledger; journal engine; transaction lifecycle; accounts; transfers; reconciliation; currencies and FX; budgets; treasury; periods and close; financial reporting; tax calculation and reporting.

### Personal and wealth
Personal finance; income/expense categorization; goals and savings; debts; net worth; investment portfolios; asset valuation; digital-asset tracking; planning and scenario analysis.

### Business and enterprise operations
CRM; sales; invoicing; procurement; inventory and warehouses; commerce/POS; payroll; HR; projects; lending and credit; collaboration; multi-entity consolidation.

### Connectivity
Banking and open-banking adapters; payment gateways; mobile money; card processors; brokers and custodians; exchange integrations; API gateway; OAuth applications; webhooks; developer portal; integration marketplace; import and migration.

### IROKA
AI gateway; model routing; orchestrator; specialized agents; permission-aware retrieval; knowledge sources; proposal/workflow interface; governance; evaluation; observability and audit.

## 7. Target architecture

The initial backend direction is a **modular monolith** with explicit module contracts and a shared transactional database. This is a target architecture, not a verified description of current code.

- Domain modules own their data and business rules.
- Cross-module operations use documented application contracts and domain events.
- Financial posting is coordinated through one authoritative posting boundary.
- Database transactions protect invariants that must commit atomically.
- Background jobs use idempotency keys, bounded retries and dead-letter/recovery handling.
- External providers are isolated behind adapters.
- Read models and analytics may be optimized separately but cannot become competing financial authorities.
- Service extraction is deferred until measured scaling or isolation needs justify it.

### 7.1 Proposed module layers
1. Experience layer: Android, web, future iOS and desktop, admin and developer portals.
2. API/application layer: authentication context, request validation, authorization, orchestration and versioned contracts.
3. Domain layer: platform foundation, financial core, personal finance, business operations, connectivity and IROKA governance.
4. Data/infrastructure layer: PostgreSQL target, encrypted object storage, job processing, event/outbox records, audit and observability.

## 8. Accounting and transaction authority

The General Ledger owns posted accounting history. A transaction application service validates a command, checks authorization and policy, coordinates the posting request, and records the resulting state. Only the ledger posting boundary creates posted journal entries.

Mandatory invariants:
- Debits equal credits for every posted journal, in the journal's accounting currency.
- A journal is posted atomically; partial posting is impossible.
- Posted entries are immutable through ordinary application paths.
- Corrections use linked reversals or adjustment journals.
- Every posting identifies tenant, legal entity, source transaction, actor or service principal, authorization evidence, idempotency key, currency and accounting period.
- Duplicate commands with the same idempotency scope return the original outcome rather than creating another posting.
- Closed-period changes follow explicit reopening or adjustment policy.
- FX rates, source, timestamp and rate version are retained for reproducibility.

## 9. IROKA authority and integration

IROKA is a governed intelligence client of MYFIN. It can:
- Read only data covered by active user and organization grants.
- Explain verified records and cite source data.
- Produce forecasts, estimates, scenarios and recommendations with uncertainty labels.
- Prepare structured proposals for payments, transfers, budgets, reconciliations or workflows.
- Submit proposals to MYFIN authorization services.

IROKA cannot:
- Authenticate itself as a human user.
- widen its own scopes or bypass consent.
- approve its own proposal or satisfy separation-of-duty requirements.
- write directly to ledger tables or mutate posted financial history.
- treat a model output as verified financial fact.
- execute consequential operations without MYFIN policy evaluation and required human approval.

The integration contract must define identity federation, actor/delegation context, scoped capabilities, consent, contract versioning, event schemas, idempotency, expiry, revocation, audit correlation and failure semantics.

## 10. Security, privacy and governance

- Strong authentication, MFA, recovery and device/session management.
- Server-side authorization on every sensitive operation.
- Tenant and entity isolation in services, queries, jobs, exports, caches, search and AI retrieval.
- Encryption in transit and at rest; documented key management and rotation.
- Privileged access monitoring, dual control for critical platform operations and emergency recovery.
- Tamper-evident audit trails for financial and privileged events.
- Data minimization, retention schedules, export and deletion workflows subject to legal retention.
- Zero-training-by-default for financial data sent to AI providers; provider routing and retention controls are explicit.
- Prompt-injection, data-exfiltration and tool-abuse defenses.
- Dependency review, SBOM, vulnerability management and secure release process.

Compliance requirements must be validated by jurisdiction and qualified advisers. The architecture provides integration and evidence capabilities; it does not itself establish regulatory compliance or licensing.

## 11. Localization and market approach

Initial localization priorities:
- Ethiopia-first rules and provider discovery.
- Amharic and English interface foundations.
- ETB as an initial default, while supporting multi-currency accounts and historical FX.
- Africa/Addis_Ababa as the initial timezone default, configurable per organization and user.
- Ethiopian tax, invoice, calendar and reporting rules implemented as versioned jurisdiction packs after authoritative validation.
- Additional countries introduced through tested localization packs, not assumptions embedded in shared financial logic.

## 12. Cross-platform delivery

- Android and responsive web first.
- Preserve the existing working Android APK as a regression baseline.
- Hybrid Android direction: retain verified application foundation and add narrowly scoped native Kotlin capabilities where needed.
- Future iOS and desktop experiences consume the same versioned APIs and domain policies.
- Shared design system supports adaptive dark/light themes, accessibility and role-aware workspaces.
- Platform-specific capabilities must not weaken backend authorization.

## 13. Offline and synchronization model

Local encrypted data is a replica, not the authoritative ledger. Offline commands are stored in a durable outbox with unique operation IDs, actor and tenant context, creation time, schema version and idempotency key. On reconnect, the server revalidates identity, permissions, limits, period status, balances and business rules.

States must distinguish at minimum: local draft, queued, submitted, accepted, rejected, conflict, posted/settled and reconciliation-required. A client must never display queued as posted. Conflict resolution is explicit and auditable; no silent last-write-wins behavior is permitted for financial records.

## 14. Reliability, performance and cost

The design target is financial-grade resilience, with an aspirational 99.95% availability objective subject to infrastructure and operational validation. RPO/RTO targets must be selected through business-impact analysis and proven by recovery exercises.

Global-scale readiness is a design goal, not an instruction to deploy costly multi-region infrastructure in the first release. Start with the simplest reliable deployment supported by free/open-source development constraints; document production cost implications separately. No paid service, subscription, model API or top-up is activated without explicit approval.

## 15. Release strategy

Unified platform, phased activation:
1. A1: complete specifications, cross-module review, resolve critical contradictions and formally freeze.
2. A2: audit repository, dependencies, architecture, current tests, backend, Android and IROKA contracts; reconcile target architecture with actual implementation.
3. A3: implement dependency-ordered increments with feature flags and regression protection.
4. A4: exact-SHA CI, test logs, artifact hashes, security/accounting evidence and independent review for critical financial changes.
5. A5: deployment only after explicit release approval, production readiness and rollback/recovery preparation.

Initial release foundation includes identity, tenancy, authorization, ledger, transactions, accounts, transfers, budgets, essential reports, governed IROKA foundation, security, offline sync foundation, connectivity architecture, unified dashboards and Android/web experiences. Each capability is activated only when its own acceptance gate passes.

## 16. Quality and release acceptance

Mandatory test families:
- Unit, integration and end-to-end tests.
- Balanced-journal and immutable-ledger invariants.
- Idempotency, concurrency and race-condition tests.
- Tenant-isolation and authorization tests.
- Reconciliation and historical FX tests.
- Offline queue, replay, conflict and recovery tests.
- IROKA scope, consent, prompt-injection and proposal approval tests.
- Provider adapter contract and failure tests.
- Performance, accessibility and localization tests.
- Backup restore and disaster-recovery exercises.
- Exact commit SHA, workflow run IDs, complete job logs and artifact SHA-256 evidence.

A feature is not production-ready solely because its UI works.

## 17. A1 exit criteria

A1 may be frozen only when:
- Companion specifications are complete enough to implement and test.
- Module ownership and dependency graph have no unresolved circular authority.
- Ledger, transaction and offline state machines are defined.
- Tenant isolation and privileged access model are reviewable.
- IROKA contracts and authority boundaries are explicit.
- API, database, migration and compatibility policies are documented.
- Security, privacy, compliance and localization risks are recorded.
- Release phases and measurable acceptance criteria are agreed.
- Critical contradictions are resolved or formally accepted with owners.
- A versioned sign-off records the exact specification revision.

**Current status:** Draft v0.1. No A1 freeze, A2 audit, implementation approval or deployment approval is implied.
