# MYFIN A3 Visual Identity & Experience Scope
Status: FROZEN — implementation scope
Baseline: 03fb3e8358e17caeb90259a59965f137c9cb79c7
Implementation branch: feat/a3-visual-identity-design-system
Owner: MYFIN A3 visual increment

## Purpose
Deliver the approved MYFIN visual enhancement package without changing financial-domain ownership, encrypted persistence contracts, or the existing financial acceptance behavior.

## V1 — Brand identity and assets
- Primary MYFIN infinity-and-finance logo, symbol-only mark, wordmark, compact and monochrome variants.
- Light-surface and dark-surface logo variants with accessible contrast.
- Android adaptive launcher icon and legacy/density icon assets.
- Branded splash screen and consistent app identity.
- Canonical asset naming and documented source SVGs.

## V2 — Complete icon pack
- Consistent vector icon family for dashboard, navigation, accounts, transactions, income, expense, transfers, banks, cash, wallets, savings, debt, budgets, goals, reports, analytics, security, privacy, profile, settings, notifications, search, filters and actions.
- Consistent stroke, viewBox, sizing, alignment and active/disabled states.
- Replace arbitrary emoji and Unicode pictograms in primary navigation and core financial actions.

## V3 — Design system
- Centralized design tokens for color, typography, spacing, radius, elevation and motion.
- Adaptive light and dark themes following system preference, with explicit user override.
- Amharic and English typography support and responsive layouts.
- Semantic status colors, accessible contrast, focus states and touch targets.
- Reduced-motion behavior.

## V4 — Reusable UI components
- Cards, buttons, icon buttons, inputs, selectors, search/filter controls, list rows, dialogs, bottom sheets, confirmation flows, loading skeletons, empty/error/offline/retry states, toasts and charts.
- Consistent component states and keyboard/screen-reader semantics.

## V5 — Screen redesign
- Dashboard and financial overview.
- Accounts and account details.
- Transaction history, details, creation and transfer flows.
- Budgets, savings goals, debt and recurring payments.
- Reports, statements, profile, security and settings.
- Personal/business workspace switching.
- Existing financial services remain the only authority for financial data and mutations; no mock financial writes may replace integrated service calls.

## V6 — Visual and Android acceptance
- Screenshot/visual baselines for all major screens.
- Light/dark, small-screen and tablet checks.
- Launcher icon and splash verification.
- Amharic/English typography and accessibility checks.
- APK asset inspection and exact SHA-256 recording.
- Financial regression: encrypted storage, account lifecycle, income/expense/transfer, workspace isolation, idempotency and process restart.
- Preserve original #16 APK baseline (SHA-256 14b2fe50f76849bf81e4e10b2fdfc20c3be1c7fe5de30b0c3fd44754ffcbcd91) and integrated acceptance APK baseline (SHA-256 b9923dc6633eb405db4031b1d400a8aa1e38a90c322e40bd0eee61d030feca2). Never overwrite or relabel either artifact.

## Implementation boundaries
- Branch starts exactly at the integrated candidate SHA above.
- No merge, release, signing or production deployment in this increment.
- Do not change financial domain behavior except where a UI integration defect requires a separately tested adapter.
- Synthetic data only in CI.
- Keep IROKA separate; it remains governed intelligence and cannot autonomously post or bypass MYFIN approvals.

## Exit criteria
Every V1–V6 item has an implementation reference and evidence. CI must build the actual MYFIN Capacitor Android app, pass existing unit/type checks and integrated emulator acceptance, and add visual-specific checks. Missing screenshot, visual, or asset evidence is not a pass.
