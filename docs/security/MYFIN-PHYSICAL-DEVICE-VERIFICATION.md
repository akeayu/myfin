# MYFIN physical-device verification

## Recommended build

Use the **empty-data UI preview APK** from the latest exact-SHA workflow artifact for physical UI and local finance testing. Its application ID is `com.myfin.app.preview` and its encrypted database is `myfin_finance_preview`. It bypasses the login gate only for preview testing and does not insert synthetic transactions.

The preview creates the standard zero-balance chart of accounts (Assets, Liabilities, Equity, Income and Expenses) so the finance UI can be tested. These system accounts are expected and are not sample transactions. Do not enter real financial records into a debug preview build.

Use the separate **normal-auth APK** (`com.myfin.app`) to inspect Login, Registration and Account Recovery screens. The current CI build has an empty `VITE_MYFIN_API_BASE_URL`, so it cannot complete live authentication until the actual API endpoint is configured.

Do not install the **CI acceptance APK** (`com.myfin.app.acceptance`) for normal use. It intentionally contains synthetic acceptance transactions in its separate database.

## Data preservation

The old `myfin_finance` database from earlier candidate builds is not opened by the current normal app; the current normal app uses `myfin_finance_v2`. The old database is not deleted. Do not clear app storage or uninstall the old package until any data in that database has been reviewed and a migration/backup decision is made.

## Physical acceptance checklist

Record handset model, Android version, build SHA, APK SHA-256, date and test outcome.

- [ ] Install the UI preview APK and confirm the new MYFIN launcher icon.
- [ ] Confirm the branded splash screen and responsive layout.
- [ ] Open Dashboard, Transactions, Accounts, Budgets, Savings Goals, Reports, Profile, Settings, Subscriptions and About.
- [ ] Switch Amharic/English and confirm the selection persists after restart.
- [ ] Switch Ethiopian/G.C. calendar and verify transaction date entry and display.
- [ ] Switch Light/Dark appearance and confirm persistence.
- [ ] Record an income transaction; confirm only income categories appear and Add New opens the in-app modal.
- [ ] Record an expense transaction; confirm only expense categories appear and Add New opens the in-app modal.
- [ ] Confirm custom categories persist after process restart and map to income/expense CoA accounts after posting.
- [ ] Confirm the Accounts page groups Assets, Liabilities, Equity, Income and Expenses.
- [ ] Force-stop and reopen; confirm encrypted local data is reopened.
- [ ] Capture screenshots and any errors.

## Current status

CI emulator acceptance does not replace this handset test. Physical-device validation remains **pending** until the handset model, Android version and actual results are supplied. Live authentication, email recovery and subscription checkout also remain blocked until the API/email/billing configuration is verified.
