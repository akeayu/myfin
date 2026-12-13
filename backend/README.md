# MYFIN API

This is the MYFIN identity, organization and subscription-state API runtime. It is a Node.js 22+ service backed by PostgreSQL.

## Run locally
1. Provision a PostgreSQL database and apply no manual SQL; the service applies the checked-in migrations on startup.
2. Copy `.env.example` to a private environment file or configure the variables in the hosting platform.
3. Set `DATABASE_URL`, a random `AUTH_TOKEN_SECRET` of at least 32 bytes, SMTP host/port/user/password/from, and allowed browser origins.
4. Install dependencies with `npm install`.
5. Start with `npm run start:api`.
6. Check `GET /health`.

## Security behavior
- Passwords are hashed with Argon2id.
- Email verification is required before registration issues a session.
- Recovery responses do not reveal whether an email exists; one-time codes expire and are attempt-limited.
- Access tokens are short-lived HMAC-signed tokens. Refresh tokens are rotated and stored only as SHA-256 hashes.
- Revoked sessions are checked server-side on every protected request.
- Organization endpoints require active server-side membership; only owner/admin roles can invite members.
- Financial records remain in the Android SQLCipher database. Server account-password recovery never rotates the Android database key.
- SMTP must be configured; the server refuses to start without it.
- CORS is restricted to configured origins. Android native clients can call the API without a browser Origin header.

## Subscription and billing
The server exposes the Free, Personal Pro, Business Pro, Enterprise and IROKA plan catalog. Prices are read from PostgreSQL plan-price rows and remain unset until explicitly configured. Checkout and cancellation deliberately fail closed while no payment provider has been selected and configured. The service never fabricates prices, successful payments or premium entitlements.

## Not yet production-enabled
- A real payment provider and verified webhook integration.
- Verified production SMTP domain and delivery monitoring.
- Production PostgreSQL host, API hostname, CORS origins, secrets and operational monitoring.
- Cross-device financial sync and server-side financial data services.
- Deployment and physical-device end-to-end acceptance.

Do not use the API as a production service until those items have been configured and independently verified.
