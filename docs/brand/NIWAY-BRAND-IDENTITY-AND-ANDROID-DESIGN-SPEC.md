# ንዋይ — NIWAY
## Brand identity and Android design specification

Status: proposed implementation specification. The Amharic brand name is selected by the user. This document does not authorize a production release, merge, or data migration.

## 1. Brand platform

- Brand: ንዋይ
- Latin transliteration: NIWAY
- Category: offline-first personal and business financial management
- Positioning: premium Ethiopian financial technology, designed for dependable everyday money management and long-term financial growth
- Brand attributes: trustworthy, precise, intelligent, calm, modern, secure
- Primary line: Manage · Grow · Prosper
- Amharic brand line (supporting copy): የፋይናንስ ነፃነትዎን ያጠናክሩ
- Avoid unverified claims such as bank-grade, guaranteed returns, or investment performance.

## 2. Master logo system

Source assets:
- `assets/brand/niway-mark.svg`: symbol-only scalable mark.
- `assets/brand/niway-wordmark.svg`: bilingual lockup.

Symbol construction:
- Gold arch: wealth, continuity and stewardship.
- Three rising bars: measurement and financial progress.
- Emerald ascending path/arrow: growth and forward movement.
- Geometric construction with clear negative space; no shadows, glows, skyline, flags or photographic background in the master mark.

Color tokens:
- Midnight navy: `#071735`
- Royal gold: `#D9A52E`
- Emerald: `#16B85B`
- Cloud white: `#F5F7FA`
- Slate: `#18243B`
- Silver: `#B9C5D6`

Logo usage:
- Full bilingual lockup for onboarding, about and marketing surfaces.
- Symbol-only mark for launcher icon, notification icon and compact navigation.
- Single-color navy or white version for monochrome contexts.
- Minimum clear space: 0.25× symbol width.
- Never stretch, rotate, add effects, recolor individual components outside approved variants, or place on low-contrast backgrounds.
- Ge'ez wordmark must use a bundled/licensed Ethiopic-capable font or system fallback and must be visually verified on Android. Do not convert the Amharic text to broken glyph outlines.
- SVG assets are the source of truth; raster exports are derived outputs. Verify transparency, glyph shaping and 24/32/48/ adaptive-icon sizes before release.

## 3. Android product principles

- Amharic-first information architecture; English is a complete selectable locale, not a partial translation.
- Ethiopian calendar is the default; Gregorian is selectable. Preserve the user's existing calendar preference.
- ETB / ብር is the initial default currency; currency values must remain exact integer minor units.
- Offline-first: core personal finance must not require an API, email login, cloud service or network connectivity.
- Existing SQLCipher database and Android Keystore key lifecycle remain authoritative.
- Rebranding must not rename, recreate, migrate destructively, clear, or re-key finance databases.
- Keep local-owner authentication distinct from optional online account sign-in for online-only integrations.

## 4. Design tokens

### Color
- `niway.navy.950` = `#071735`
- `niway.navy.900` = `#0B2044`
- `niway.gold.500` = `#D9A52E`
- `niway.gold.300` = `#FFE08A`
- `niway.emerald.500` = `#16B85B`
- `niway.surface.light` = `#F5F7FA`
- `niway.surface.dark` = `#101B30`
- `niway.text.light` = `#18243B`
- `niway.text.dark` = `#F5F7FA`

Gold and emerald are accents, not large text backgrounds. All text and controls must meet WCAG AA contrast. Do not encode income/expense or success/failure by color alone.

### Typography
- Amharic: Noto Sans Ethiopic or a verified Android Ethiopic system font.
- Latin: Inter or Roboto.
- Use tabular numerals for balances, amounts and ledger columns.
- Base body 14–16sp; secondary labels 12–14sp; page title 22–28sp; large balance 30–36sp.
- Support Android font scaling and long Amharic strings without clipping.

### Shape and elevation
- 12dp standard card radius; 16dp feature-card radius; 8dp input radius.
- Prefer subtle tonal separation over heavy shadows or glass effects.
- Minimum touch target 48dp.
- Use consistent 4dp spacing increments.

## 5. Screen specifications

1. Splash: symbol centered, bilingual name, short fade only; no blocking network calls.
2. First-run onboarding: concise value proposition, locale choice, calendar explanation, then local owner enrollment.
3. Local owner enrollment: profile fields, passphrase and confirmation, show/hide control, validation and recovery explanation. Never offer backup import in login/registration.
4. Returning owner unlock: local passphrase, optional configured PIN, optional strong biometric, visible show/hide, throttling feedback, no email/password requirement.
5. Dashboard: available balance, income, expenses, net movement, quick actions, recent transactions, budget/savings progress, date context.
6. Accounts: account balances, account type, currency and reconciliation state.
7. Transactions: search, filters, income/expense/transfer, category, account, dual-calendar date display and immutable correction flow.
8. Budgets: period, category allocation, spent/remaining and clear over-budget state.
9. Savings goals: target, current amount, progress and target date.
10. Reports: selected reporting calendar and range, summary, category breakdown, timeline and verified CSV/XLSX/PDF export.
11. Settings: profile, locale, calendar, theme, currency, security, backup/restore, subscription and about.
12. Business workspace: isolated local business vault, separate credentials where configured, explicit workspace switching.

## 6. Authentication and startup contract

Local-first Android startup is the default:
- Native Android owner vault is the authentication authority.
- First install with no owner: show enrollment.
- Existing owner, locked: show unlock options.
- Successful local unlock: verify native session, then open the existing encrypted database in place.
- Workspace visible only after SQLCipher verification, migrations, finance services and initial refresh complete.
- Wrong credential, unavailable Keystore key, database integrity error or migration error must fail closed without deleting or replacing data.
- App background, inactivity timeout and process restart lock the owner vault.
- Online sign-in is a separate opt-in capability for online-only operations; it must not gate local finance.

## 7. Data preservation / recovery invariants

- Never uninstall the app as a troubleshooting step.
- Never clear app storage, reset the database, delete SQLite/WAL/SHM files, overwrite an existing database, or silently regenerate a missing Keystore key.
- Preserve `myfin_finance_v2` and legacy `myfin_finance` independently.
- Do not auto-rekey or auto-restore.
- Recovery is user-mediated using the existing encrypted recovery envelope and must not overwrite a live database.
- Before any migration or recovery experiment, use a separately verified encrypted backup and confirm its restore path; do not assume an unverified backup exists.

## 8. Accessibility, localization and quality

- TalkBack labels for every icon-only action.
- Keyboard/focus order and visible focus state.
- Contrast AA, 48dp targets, responsive layouts and font scaling.
- Amharic/English parity for validation, empty, loading, success and failure states.
- Ethiopian date rendering and conversion tested against reference vectors.
- Financial amounts use integer minor units and locale-aware formatting.
- Avoid truncating account names, category labels and long Amharic content.

## 9. Acceptance gates

- SVG validates and renders at 24, 32, 48, 96, 192, 512 px.
- Android adaptive icon and splash assets pass visual inspection on light/dark system surfaces.
- Full Amharic and English screenshot review across all screens.
- Login acceptance: fresh install enrollment; existing owner passphrase; correct and incorrect PIN; biometric if enabled; process restart; background lock; database open and integrity; preserved balances and transaction identities.
- No network required for local finance startup.
- Migration and encrypted backup/restore tests pass without destructive operations.
- Exact-SHA TypeScript and Android CI pass; physical-device test evidence is still required.

## 10. Login defect investigation — current evidence

Repository: `akeayu/myfin`
Inspected candidate: `fdd6708ed31c2f66fd73bdda10fd115742d30050`
Relevant implementation:
- `app/main.ts`: local-first startup and owner enrollment/unlock UI.
- `src/security/android-owner-vault.ts`: typed Capacitor owner-vault bridge.
- `native/android/MyfinOwnerVaultPlugin.java`: native credential verifier and session lifecycle.
- `src/security/android-keystore.ts`: database key provider.
- `src/storage/capacitor.ts`: encrypted SQLCipher open and integrity verification.
- `migrations/001...` through `007...`: finance schema migrations.

Verified source behavior:
- Local-first is the default unless the build explicitly sets `VITE_MYFIN_LOCAL_FIRST=0`.
- Local-first startup hides the remote email/password forms and uses local owner enrollment/unlock.
- A local owner unlock is followed by encrypted database open, migrations, finance service initialization and initial refresh.
- Startup failure locks the owner vault and returns to the gate; it does not intentionally reset the database.
- The inspected migration list includes migration 006 once; no duplicate 006 entry is present in this candidate.
- The source alone does not establish the user's exact runtime failure. A failed unlock and a successful credential followed by database-open/migration failure are different defects and require separate evidence.

Required diagnostic evidence before a code-level login repair:
- Identify the actual screen: local passphrase, PIN, biometric, first-run enrollment, or remote email/password.
- Capture the exact on-screen error and relevant `MYFIN_OWNER_UNLOCK`, `MYFIN_LOCAL_FIRST_STARTUP`, and `MYFIN_STARTUP_TIMING` log lines, with credentials and personal data redacted.
- Record app package/version and build SHA.
- Do not ask for or collect any password, PIN, recovery phrase, database key or backup secret.

## 11. Implementation sequencing

1. Freeze this brand and Android design specification.
2. Validate the master SVG and Ethiopic typography on-device.
3. Implement brand tokens, assets, splash and owner-gate redesign without touching storage/auth logic.
4. Implement remaining screen styling in small reviewable batches.
5. Independently diagnose local-owner authentication and workspace startup using the evidence above.
6. Patch only the proven failure; add regression tests and exact-SHA Android acceptance.
7. Physical-device validation and independent security review.
8. Production signing/release only after explicit approval.
