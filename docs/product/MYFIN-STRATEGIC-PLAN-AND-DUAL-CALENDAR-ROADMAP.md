# MYFIN Strategic Plan and Dual-Calendar Roadmap

**Planning baseline:** 16 December 2026 G.C. / 7 Tahsas 2019 E.C.  
**Planning timezone:** Africa/Addis_Ababa  
**Default calendar:** Ethiopian Calendar (E.C.)  
**Alternate calendar:** Gregorian Calendar (G.C.)  
**Canonical storage:** ISO Gregorian date (YYYY-MM-DD) for ledger, event and due-date persistence.  
**Release track:** A3.6.2 strategic calendar and production hardening, based on PR #19.

## 1. Strategic intent
MYFIN is the secure, local-first personal and business financial management platform. It combines encrypted financial records, double-entry accounting foundations, budgets, savings goals, reports, five-year strategic planning, daily execution tracking and governed ecosystem integrations.

The strategic calendar is a planning and execution layer, not merely a date-format preference. Every plan, objective, milestone, review, recurring commitment, report and reminder must resolve to one canonical Gregorian date range and render consistently in E.C. or G.C. without changing financial history.

## 2. Calendar contract
- E.C. is the default for onboarding, profile dates, strategic plans, operational schedules, reports and daily activity.
- G.C. is a user-selectable alternate display and input calendar.
- Amharic locale uses the thirteen Amharic E.C. month names; English locale uses transliterated month names. G.C. month labels follow the selected language.
- Persist canonical Gregorian ISO dates. Preserve chosen input/display calendar and entered year/month/day where provenance is required.
- E.C. supports 13 months and Pagume 5/6 days. Validate leap years before saving.
- Planning and due-date boundaries use Africa/Addis_Ababa local-day semantics.
- Weekly review runs Monday–Sunday. Monthly, quarterly and annual periods follow the selected calendar. E.C. quarters are months 1–3, 4–6, 7–9 and 10–13.
- Exports show the selected calendar label and retain canonical ISO dates for reconciliation.
- Changing display calendar never alters ledger dates, transaction timestamps, payment dates or historical reports.

## 3. Five-year strategy hierarchy
| Level | Purpose | Required evidence |
|---|---|---|
| Five-year horizon | Mission, strategic themes and measurable outcomes | Baseline, target, owner, metric, unit and five annual periods |
| Annual | Yearly outcomes and resource allocation | Approved annual target and year-end review |
| Quarterly | Delivery priorities and corrective actions | Quarterly milestones, variance and decision log |
| Monthly | Deliverables and resource commitments | Named owner, due date and completion evidence |
| Weekly | Execution and risk review | Planned work, completed work, blockers |
| Daily | Practices and operating discipline | Planned vs completed activities, timestamp and notes |

A daily activity contributes to a strategic objective only through an explicitly defined metric relationship. MYFIN must not fabricate targets, progress or causal claims.

## 4. Product roadmap and release gates
### A3.6.2 — Strategic calendar foundation
- Add E.C./G.C. period computation for daily, weekly, monthly, quarterly and annual cadences.
- Add five-year annual timeline generation.
- Use one date conversion boundary and canonical Gregorian persistence.
- Add E.C. leap/Pagume, G.C. month-end, quarter and five-year horizon tests.
- Add E.C./G.C. plan date entry and dual-date timeline display in the app.

### A3.7 — Strategy execution
- Persist objectives, annual/quarterly milestones and review history in encrypted local storage.
- Add milestone owners, target values, status, due date and evidence attachments.
- Add planned vs actual daily/weekly/monthly practice tracking and objective variance.
- Provide daily, weekly, monthly, quarterly and annual calendar views.

### A3.8 — Financial completeness
- Complete invoice lifecycle: draft, issue, payment allocation, credit note, reversal and balanced journal posting.
- Implement customer/supplier receivables and payables with immutable ledger references.
- Complete reports, drill-down, export and reconciliation across personal and business workspaces.
- Do not ship placeholder invoice actions or claim unsupported statutory compliance.

### A3.9 — Data portability and ecosystem
- Implement isolated encrypted backup import in Settings, with preview, integrity verification, explicit destination selection and rollback. Never silently overwrite a live database.
- Complete IROKA opt-in connection, least-privilege scope, proposal review and explicit approval.
- Keep ARNA ONE, AEGIS ONE and other ecosystem boundaries distinct, revocable and consent-based.
- Show an integration as connected only after authentication and health check succeed.

### A3.10 — Production hardening and release
- Typecheck, full unit suite, migration tests, Android native build and exact-SHA APK evidence.
- Clean-install, owner registration, correct/wrong credential, lock, process-restart and SQLCipher integrity acceptance.
- E.C./G.C. conversion and date-range acceptance, including New Year, Pagume, leap years and month-end recurrence.
- Backup import acceptance on a second isolated database/device, wrong-key and tamper rejection.
- Accounting invariants, journal balance, reversal and reconciliation tests.
- Amharic and English physical-device review, accessibility and small-screen layout.
- Independent security/accounting review and explicit release approval.

## 5. Five-year strategic calendar
Planning horizon: **2019–2023 E.C.**, approximately **11 September 2026–11 September 2031 G.C.** Exact boundaries must be calculated by the calendar conversion library, never hard-coded approximately.

| Strategic year | E.C. period | Approximate G.C. period | Strategic focus |
|---|---|---|---|
| Year 1 | 2019 E.C. | Sep 2026–Sep 2027 | Stabilize local-first core, dual calendar, identity, encrypted data and reporting |
| Year 2 | 2020 E.C. | Sep 2027–Sep 2028 | Complete accounting workflows, invoices, receivables/payables and reconciliation |
| Year 3 | 2021 E.C. | Sep 2028–Sep 2029 | Strategy execution, automation, analytics and controlled IROKA integration |
| Year 4 | 2022 E.C. | Sep 2029–Sep 2030 | Business/organization scale, governance, performance and ecosystem integrations |
| Year 5 | 2023 E.C. | Sep 2030–Sep 2031 | Auditability, resilience, product maturity, security certification and strategic review |

## 6. First-year delivery calendar
| Window | Calendar alignment | Delivery priority | Exit evidence |
|---|---|---|---|
| Dec 16–31, 2026 | Tahsas 7–22, 2019 E.C. | Freeze scope, strategic calendar, release checklist and exact-SHA baseline | Approved plan, test matrix, source SHA |
| Jan–Mar 2027 | Tir–Megabit 2019 E.C. | Dual-calendar UI, five-year timeline, clean install/login and report integrity | Calendar boundary tests, emulator + physical-device evidence |
| Apr–Jun 2027 | Miazia–Sene 2019 E.C. | Invoice/accounting implementation and financial reconciliation | Balanced journal, payment allocation, reversal and reports |
| Jul–Sep 10, 2027 | Hamle–Pagume 2019 E.C. | Backup restore, integrations, hardening and production review | Second-device restore, security/accounting review, release sign-off |

These are planning windows, not claims that implementation or regulatory approval has occurred. Reforecast monthly using completed evidence and blockers.

## 7. Operating review cadence
- Daily: record practices, financial events, blockers and security warnings.
- Weekly: review execution, defects, overdue milestones and next-week commitments.
- Monthly: compare actuals to plan, reconcile accounts and revise forecasts.
- Quarterly: approve priorities, resource allocation and risk responses.
- Annually: close the strategic year, review financial statements and reset annual targets.
- Five-year: evaluate strategic outcomes and authorize the next horizon.

Each review stores calendar basis, canonical start/end dates, actuals, variance, decision owner and supporting evidence.

## 8. Release baseline and constraints
- Current candidate before this change: PR #19, branch fix/android-local-first-device-feedback, SHA 64c128682ca588bdbdb13a9f37fe400db31b8ac7.
- CI emulator first-install and process-restart evidence is not physical-device acceptance and does not prove normal password login on a Samsung A16.
- Settings currently supports encrypted backup export; safe import remains unimplemented.
- Invoice implementation and independent accounting/security review remain release gates.
- No merge, tag, Play Store publication, production deployment or production data migration is implied by generating a release candidate.
- Preserve existing financial databases. No reset, destructive restore or credential bypass.
- Use GitHub free Actions and exact-SHA artifacts. Production deployment remains separately approved/manual.

## 9. Release acceptance matrix
| Gate | Required result |
|---|---|
| Calendar conversion | Round-trip and boundary tests pass for E.C./G.C., including Pagume 5/6 |
| Strategic schedule | Five annual periods and quarter/month/week/day bounds match selected calendar |
| Financial data | Canonical dates, currency and reversal semantics unchanged by display calendar |
| Authentication | First install, registration, password login, wrong password and restart pass |
| Encrypted storage | SQLCipher integrity and restart pass; keys remain Keystore protected |
| Backup recovery | Import into isolated destination passes; wrong-key/tamper fail closed; live data untouched |
| Accounting | Balanced journal, allocations, reversals and reconciliation pass |
| Device | Physical-device acceptance in Amharic and English |
| Security | Independent review findings resolved or formally accepted |
| Release | Exact SHA, APK SHA-256, dependency review, signed release artifact and approval recorded |
