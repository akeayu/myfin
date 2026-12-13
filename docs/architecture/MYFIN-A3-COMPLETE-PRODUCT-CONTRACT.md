# MYFIN A3 Complete Product and Backend Contract

Status: implementation baseline; no production backend is claimed by this specification.

## Product boundary
MYFIN is the system of record for identity-linked financial workspaces, profiles, accounts, budgets, transactions, reports, subscriptions and user-authorized integrations. IROKA remains a separately authorized intelligence service and cannot post, reverse, transfer or mutate ledger data autonomously.

## Android application requirements
- First-run onboarding: register or sign in; choose personal or organization account.
- Authentication: sign-in, registration, sign-out, session refresh, recovery challenge and credential reset.
- Profiles: personal profile; organization profile, legal identity, members, roles and invitations.
- Financial workspace: dashboard, ledger-backed accounts, income, expenses, transfers, budgets, savings, reports and statements.
- Settings: language, locale, currency, theme, security, privacy, notifications, devices, backup and recovery.
- About: product identity, version/build, legal notices, privacy policy, support and open-source notices.
- Subscription: Free, Personal Pro, Business Pro, Enterprise and optional IROKA packages. Display features, entitlements, usage, renewal state, upgrade/downgrade/cancellation and billing history. No price or payment success may be fabricated.
- All financial writes remain encrypted at rest on Android, idempotent, balanced, auditable and recoverable. The existing SQLCipher + Android Keystore storage path is a protected dependency.

## Backend API contract
The remote API is authoritative for identity, sessions, organizations, membership, subscription state and cross-device synchronization. API calls must be versioned, authenticated, tenant-scoped, idempotent where they mutate state, rate-limited and auditable. The server must never accept a client-supplied user or organization ID as authorization proof.

Required route families:
- `POST /v1/auth/register`, `POST /v1/auth/login`, `POST /v1/auth/refresh`, `POST /v1/auth/logout`
- `POST /v1/auth/recovery/start`, `POST /v1/auth/recovery/complete`
- `GET/PATCH /v1/profile`, `GET/PATCH /v1/organizations/{organizationId}`
- `GET/POST /v1/organizations/{organizationId}/members`, role and invitation endpoints
- `GET /v1/subscriptions/catalog`, `GET /v1/subscriptions/current`, checkout/portal/cancel endpoints backed by a real payment provider
- `GET /v1/sync/changes`, `POST /v1/sync/commands` with stable idempotency keys and server receipts.

## Security and recovery rules
- Server passwords: Argon2id or an equivalently reviewed password-hashing implementation; never plain SHA-256.
- Recovery: one-time, expiring, rate-limited challenge delivered through a verified channel. Do not disclose whether an account exists. Resetting a password must not silently decrypt or replace the local SQLCipher key.
- Access tokens: short-lived; refresh tokens rotated, hashed at rest, revocable and bound to a session/device.
- Organization access: every operation verifies active membership and role on the server; client-side hiding is not authorization.
- Subscription: entitlements derived server-side from verified billing events and current subscription state. Client cache is informational and cannot grant premium access.
- Offline: local encrypted finance operations may continue within explicitly supported offline policy. Sync must reconcile server receipts and never duplicate journal postings.
- IROKA: scoped, consented, data-minimized read/proposal access; every financial action requires explicit owner approval in MYFIN.

## Release gates
1. Contract and migration tests.
2. API integration tests with a real persistent adapter and verified mail/payment adapters.
3. Android end-to-end tests for registration, login, recovery, profiles, organization roles, financial flows and subscriptions.
4. SQLCipher process-restart and recovery tests remain green on the same exact SHA.
5. Physical-device acceptance; APK is a full product build, never a smoke harness.
6. No production credentials, deployment, merge or live payment activation without separate approval.
