# MYFIN Module Inventory and Ownership Map

**Document ID:** A1-MOD-001  
**Version:** 0.1  
**Status:** Draft — review required  
**Companion:** [Master blueprint](MASTER-BLUEPRINT.md)

## 1. Module design rules

- A module owns its domain rules and authoritative records.
- Other modules access owned data through application contracts or explicitly defined read models.
- No module writes another module's tables directly.
- The General Ledger is the sole authority for posted accounting history.
- The transaction application service coordinates commands; it does not create a second ledger.
- Cross-module workflows use durable events/outbox patterns and idempotent consumers.
- All tenant-owned operations carry verified tenant and legal-entity context.
- Module boundaries are logical boundaries in the initial modular monolith, not a requirement for separate deployables.

## 2. Foundation modules

| ID | Module | Ownership and responsibility | Key dependencies |
|---|---|---|---|
| FND-01 | Identity | Principals, credentials, MFA, sessions, recovery and device trust | None |
| FND-02 | Organization | Tenants, organizations, legal entities, branches and memberships | Identity |
| FND-03 | Authorization | Roles, permissions, policy decisions, delegation and separation of duties | Identity, Organization |
| FND-04 | Subscription | Plans, entitlements, quotas and billing state | Organization, Authorization |
| FND-05 | Configuration | Global, jurisdiction and tenant configuration versions | Organization, Authorization |
| FND-06 | Audit | Append-only security, administrative and financial audit evidence | Identity, Organization |
| FND-07 | Notification | Preferences, templates, delivery attempts and channel adapters | Identity, Organization |
| FND-08 | Workflow | Workflow definitions, instances, tasks and approval routing | Authorization, Audit |
| FND-09 | Document | Document metadata, versions, access grants, retention and integrity references | Identity, Organization, Audit |
| FND-10 | Search | Permission-aware indexing and search projections | Authorization, domain read models |
| FND-11 | Localization | Locale, timezone, currency display and jurisdiction-pack metadata | Configuration |
| FND-12 | Feature Management | Feature flags, staged activation and tenant entitlements | Organization, Authorization, Subscription |

## 3. Financial core modules

| ID | Module | Ownership and responsibility | Key dependencies |
|---|---|---|---|
| FIN-01 | Chart of Accounts | Account taxonomy and entity-specific account mappings | Organization, Configuration |
| FIN-02 | General Ledger | Journals, journal lines, posting state, reversals and period linkage | Chart of Accounts, Period Management |
| FIN-03 | Transaction | Business transaction lifecycle, command validation and posting orchestration | Authorization, Account, Ledger |
| FIN-04 | Account | Financial account metadata and account ownership | Identity, Organization |
| FIN-05 | Transfer | Transfer intent, funding/beneficiary references and execution state | Account, Transaction, Payment Connect |
| FIN-06 | Reconciliation | Statement imports, matching proposals and reconciliation outcomes | Account, Ledger, Banking Connect |
| FIN-07 | Currency | Currency metadata, FX quotes, historical rates and valuation policy | Configuration |
| FIN-08 | Budget | Budgets, allocations, thresholds and variance calculations | Account, Ledger read models |
| FIN-09 | Treasury | Cash positions, liquidity forecasts and treasury operations | Account, Ledger, Currency |
| FIN-10 | Period Management | Accounting calendars, period status, close and controlled reopen | Organization, Ledger |
| FIN-11 | Reporting | Financial statements, management reports and report snapshots | Ledger read models, Currency, Authorization |
| FIN-12 | Tax | Versioned tax rules, calculations and filing evidence | Transaction, Ledger, Localization, Document |

### Posting authority

Transaction coordinates a posting request. General Ledger validates and records the journal in one database transaction. No other module may insert, update or delete posted journal records. Domain modules may create source documents and request posting through the contract.

## 4. Personal finance and wealth modules

| ID | Module | Ownership and responsibility | Key dependencies |
|---|---|---|---|
| PER-01 | Personal Finance | Personal workspace and financial overview preferences | Identity, Account, Reporting |
| PER-02 | Income and Expenses | Categorization rules and spending projections | Transaction, Ledger read models |
| PER-03 | Savings and Goals | Goals, targets and progress | Account, Budget |
| PER-04 | Debt Management | Liability agreements, schedules and repayment tracking | Account, Transaction |
| PER-05 | Net Worth | Asset/liability valuation snapshots and provenance | Account, Investment, Debt |
| PER-06 | Investment | Portfolio, holdings, orders/proposals and valuation provenance | Currency, Document, Connect adapters |
| PER-07 | Digital Assets | Wallet references, token holdings and chain observation records | Investment, Connect, Risk |
| PER-08 | Financial Planning | Plans, scenarios and forecast assumptions | Reporting, Budget, IROKA proposal contracts |

Investment and digital-asset modules distinguish manually entered positions, provider-verified positions, market estimates and AI projections. Custody and execution are provider- and jurisdiction-dependent.

## 5. Business and enterprise modules

| ID | Module | Ownership and responsibility | Key dependencies |
|---|---|---|---|
| ENT-01 | CRM | Customer identity references, leads, opportunities and interactions | Organization, Document, Notification |
| ENT-02 | Sales | Quotes, sales orders, pricing and fulfillment intent | CRM, Inventory, Invoicing |
| ENT-03 | Procurement | Requisitions, purchase orders, supplier workflows | CRM/vendor records, Inventory, Workflow |
| ENT-04 | Inventory | Items, locations, stock movements and costing subledger | Sales, Procurement, Transaction, Ledger |
| ENT-05 | Invoicing | Invoice lifecycle, receivables/payables source documents | CRM, Sales, Procurement, Transaction |
| ENT-06 | Payroll | Payroll runs, payslips, deductions and posting requests | HR, Workflow, Tax, Ledger |
| ENT-07 | Human Resources | Employee records, contracts, departments and workforce data | Identity, Organization, Document |
| ENT-08 | Project Management | Projects, tasks, milestones, commitments and cost allocations | Organization, Procurement, Transaction |
| ENT-09 | Lending | Applications, facilities, schedules, collateral and servicing | Identity, Workflow, Risk, Ledger |
| ENT-10 | Commerce | POS, subscriptions, catalog and order orchestration | Sales, Inventory, Payment Connect |
| ENT-11 | Collaboration | Channels, messages, rooms and shared work context | Identity, Organization, Document |
| ENT-12 | Enterprise Consolidation | Consolidation mappings, eliminations and group reporting | Ledger, Currency, Reporting |

## 6. Connectivity and developer modules

| ID | Module | Ownership and responsibility | Key dependencies |
|---|---|---|---|
| CON-01 | Banking Connect | Bank-provider adapters, consent and statement synchronization | Identity, Authorization, Account |
| CON-02 | Payment Connect | Payment initiation/status adapters and provider references | Authorization, Transfer, Transaction |
| CON-03 | Mobile Money | Mobile-money-specific provider adapters | Payment Connect |
| CON-04 | Exchange Connect | Regulated exchange connectivity and data ingestion | Authorization, Investment |
| CON-05 | Broker Connect | Broker/custodian connectivity and position/order status | Authorization, Investment |
| CON-06 | API Gateway | External client authentication, routing, quotas and policy enforcement | Identity, Authorization |
| CON-07 | Webhooks | Signed event delivery, retries and endpoint management | Audit, API Gateway |
| CON-08 | Developer Portal | App registration, credentials, docs and sandbox access | API Gateway, Subscription |
| CON-09 | Integration Marketplace | Extension metadata, review and installation lifecycle | Developer Portal, Authorization |
| CON-10 | Import and Migration | Source mapping, staging, validation and reconciliation | Document, Transaction, Ledger read models |

Provider adapters never become the authority for MYFIN's internal balances or posted ledger records. External status is retained as provider evidence and reconciled against MYFIN records.

## 7. IROKA modules

| ID | Module | Ownership and responsibility | Key dependencies |
|---|---|---|---|
| AI-01 | AI Gateway | Model routing, provider policy and credentials boundary | AI Governance |
| AI-02 | Orchestrator | Agent plans, tool routing and bounded workflow execution | AI Gateway, Authorization |
| AI-03 | Financial Intelligence | Financial explanations, analysis and forecasts | Permission-aware read models |
| AI-04 | Accounting Agent | Accounting explanations and draft assistance | Ledger read models, Document |
| AI-05 | Investment Agent | Portfolio analysis and research assistance | Investment, market data adapters |
| AI-06 | Tax Agent | Tax explanation and scenario assistance | Tax, jurisdiction packs |
| AI-07 | Risk Agent | Anomaly signals and risk explanations | Risk signals, authorized data |
| AI-08 | Business Intelligence Agent | Business performance and forecasting | Reporting, business read models |
| AI-09 | Document Intelligence | OCR, extraction and document analysis | Document, AI Governance |
| AI-10 | Knowledge Retrieval | Permission-aware RAG and source provenance | Authorization, Search, Document |
| AI-11 | AI Governance | Consent, scopes, policy checks, redaction and output validation | Identity, Authorization, Audit |
| AI-12 | AI Observability | Model/version/tool traces, evaluations and cost/usage telemetry | Audit, AI Gateway |

IROKA agents use narrowly scoped tools. A proposal is a request to MYFIN, not an authorization token. MYFIN re-evaluates actor, consent, permissions, limits, approvals, idempotency and transaction state at execution time.

## 8. Cross-platform experiences

| Experience | Purpose | Backend authority |
|---|---|---|
| Android | Mobile personal/business finance and native device features | MYFIN APIs |
| Web | Responsive personal, business and enterprise workspace | MYFIN APIs |
| iOS | Future mobile experience | MYFIN APIs |
| Desktop | Future professional desktop workspace | MYFIN APIs |
| Admin | Platform operations and governance | MYFIN administrative APIs |
| Developer | API and integration lifecycle | Developer/API services |
| IROKA Assistant | Unified conversational intelligence | IROKA gateway + MYFIN scoped tools |

## 9. Dependency and cycle controls

- Identity is foundational; it must not depend on financial modules.
- Organization depends on Identity; authorization depends on Identity and Organization.
- Ledger depends on Chart of Accounts and Period Management; it must not depend on CRM, UI or AI.
- Transaction may call the ledger posting contract; the ledger must not call Transaction to decide whether a journal is balanced.
- Reporting consumes authorized read models; it does not write source domain records.
- Provider adapters call MYFIN application contracts; core financial modules do not depend on provider SDKs.
- IROKA depends on scoped MYFIN APIs; MYFIN does not depend on model availability to perform core accounting.
- Notification delivery failure must not roll back a successfully committed ledger posting.
- Search and analytics are projections; projection lag must be visible and must not alter authoritative balances.

## 10. Shared cross-cutting requirements

Every module must define:
- Data owner and tenant/entity scope.
- Application commands and query contracts.
- Authorization policies and privileged operations.
- Audit events and correlation identifiers.
- Idempotency and retry behavior.
- Transaction and consistency boundaries.
- Error taxonomy and recovery behavior.
- Data retention and export/deletion rules.
- Metrics, logs and health indicators.
- Unit, integration, security and contract tests.

## 11. Review checklist

- [ ] Every entity has one authoritative owner.
- [ ] No circular module ownership exists.
- [ ] Ledger posting has one controlled path.
- [ ] Tenant context is enforced in all execution paths.
- [ ] AI and integrations cannot bypass authorization.
- [ ] Async events are durable, versioned and idempotent.
- [ ] Read models identify freshness and provenance.
- [ ] Provider failures cannot corrupt internal financial state.
- [ ] Each module has measurable acceptance criteria.

**Status:** Draft v0.1; to be reconciled against actual repository structure during A2.
