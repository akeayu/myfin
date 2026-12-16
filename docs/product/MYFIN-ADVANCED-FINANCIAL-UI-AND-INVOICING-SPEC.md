# MYFIN Advanced Financial UI and Invoicing Specification

**Status:** Product requirements for staged implementation; invoice workflows are not yet represented as implemented.
**Baseline:** MYFIN PR #19 candidate `3442b849ae38475fdceff1d9020a635b1e3e5c2c`.
**Principles:** Local-first, entity-isolated SQLCipher storage, double-entry ledger integrity, Amharic/English parity, E.C./G.C. correctness and explicit user authorization.

## 1. Reusable UI foundation

Build a consistent reusable component layer before multiplying pages. Components must be accessible, touch/keyboard operable, responsive and fully localized.

- **PageHeader:** title, contextual description, breadcrumb/back action and primary action.
- **MetricCard:** amount, currency, period, comparison and accessible trend description.
- **DataTable / RecordList:** sorting, filtering, pagination, empty/loading/error states and detail navigation.
- **RecordDetailPanel:** immutable identity, status, dates, related records, attachments, audit history and permitted actions.
- **FilterBar:** E.C./G.C. date range, entity, account, category, status and search.
- **FormField:** label, hint, validation, currency/date controls and accessible errors.
- **StatusBadge:** draft, pending, issued, partially paid, paid, overdue, voided, reversed and failed.
- **ConfirmDialog:** explicit confirmation for issue, payment allocation, void, reversal and destructive actions.
- **ChartCard:** localized labels, selected-calendar grouping, currency-aware values and text alternatives.
- **ExportPanel:** report scope, filters, preview/count, format, generation status and share/save action.
- **EmptyState / LoadingState / ErrorState:** reusable, translated and actionable.

No advanced page should be a decorative shell. Every page needs a data source, authorization boundary, lifecycle, empty/error behavior and acceptance tests.

## 2. Recommended advanced pages

1. Dashboard: net worth, cash flow, recent activity, reminders and exceptions.
2. Transactions: searchable register and detail page with source account, date, category, memo, posted/reversed status and journal history.
3. Accounts: account list, balance, currency, detail, activity and reconciliation status.
4. Budgets and goals: plan, actual, variance, contribution history and period drill-down.
5. Reports: income statement, cash flow, balance sheet, account statement, category analysis, budget variance and receivable/payable aging.
6. Invoices and customers: invoice register, customer directory/detail, invoice detail, receipts, credit notes and outstanding balances.
7. Suppliers and bills: supplier directory/detail, bills, payments and payable aging.
8. Schedules and reminders: recurring templates, upcoming obligations, approval queue and execution history.
9. Notifications: entity-scoped inbox, read/archive state and privacy preferences.
10. Profile, security and data: local vault, biometric/PIN, backup/restore, exports, language, calendar and tutorial replay.

## 3. Invoice service — domain and lifecycle

### Core records
- Customer: entity ID, legal/display name, contact details, optional configurable tax identifiers, billing address and active status.
- Invoice: entity ID, customer ID, unique entity-scoped number, issue/due dates, currency, status, subtotal, discounts, tax total, grand total, notes and immutable timestamps.
- Invoice line: description, quantity, unit price, discount and explicit tax treatment.
- Payment allocation: invoice ID, payment/receipt reference, amount, currency, allocation date and idempotency key.
- Credit note: source invoice, reason, lines, amount and reversal/adjustment references.
- Document artifact: version, content hash, generated time, locale, calendar basis and file reference.

### Lifecycle
`draft → awaiting_approval → issued → partially_paid → paid`

Additional states: `overdue`, `voided`, `credited`, `cancelled`.

Draft edits are permitted. Once issued, financial terms are immutable; corrections use a credit note or controlled reversal. Issue/payment operations must be idempotent.

### Accounting behavior
- Draft creation does not post to the ledger.
- Issuing an invoice posts balanced receivable, revenue and configured tax lines atomically.
- Partial/full payment allocations reduce receivables and reconcile to a posted payment entry.
- Void/credit operations create compensating entries; never edit posted journal history.
- Invoice total, payment allocations, open balance and ledger balances must reconcile.
- No cross-entity customer, invoice, payment or attachment access.
- An invoice cannot be marked paid from a reminder or status toggle alone; it requires a recorded payment allocation.

### Ethiopian compliance boundary
Tax rates, VAT, withholding, statutory numbering, seller/buyer identifiers and mandated invoice layouts remain configurable and disabled until reviewed against current authoritative Ethiopian requirements. Do not claim legal or tax compliance based on assumptions.

## 4. Reports and export

- CSV: transactions, account activity, journal lines, invoices, customers, suppliers and schedules.
- PDF: invoices, receipts, account statements, income statement, balance sheet, cash-flow report, budget variance and aging reports.
- XLSX: multi-sheet management reports with explicit currency/date columns and formula-injection protection.
- JSON: versioned data portability export.
- Every export includes entity, selected date range, currency, calendar basis, locale, generation timestamp and schema/version metadata.
- Exports must never include PINs, keys, password verifiers, session tokens or other secrets.
- Encrypted database backup remains separate from ordinary report exports.

## 5. Delivery sequence

- **A3.6.1 — Experience baseline:** first-run tutorial, warm welcome/splash, consistent localization, report export and transaction detail.
- **A3.6.2 — Reusable UI foundation:** page headers, cards, lists/tables, filters, detail panels, forms, status badges and dialogs.
- **A3.6.3 — Invoice domain:** migration, service, validation, idempotency, entity isolation and balanced posting/reversal tests.
- **A3.6.4 — Invoice UI:** customers, invoice list/detail, create/edit draft, issue, payment allocation, receipts and credit notes.
- **A3.6.5 — Document and management reports:** PDF/CSV/XLSX/JSON, preview, sharing and reconciliation.
- **A3.6.6 — Independent accounting/security review and physical-device acceptance.

## 6. Release acceptance

- Amharic and English translation parity across screens, validation states, charts, documents and exports.
- E.C./G.C. month labels remain consistent, including Pagume/leap-year boundaries.
- Every list record opens the correct entity-scoped detail page.
- Invoice issue/payment/reversal is atomic, balanced, idempotent and auditable.
- Customer, invoice, payment and document data remain isolated between personal/business vaults.
- Exports are complete, formula-safe, locale-correct and do not expose secrets.
- Physical-device review covers small Android screens, offline operation, process restart and accessibility.
