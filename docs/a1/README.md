# MYFIN A1 — Product and Architecture Specification

**Version:** 0.1  
**Status:** Draft for review; not approved or frozen. A1 cross-document review is recorded; A2 source audit has been corrected to include MYFIN implementation candidate branches, the encrypted-storage POC and the separate IROKA repository; MYFIN user identity/session and production integration gaps remain open.  
**Baseline branch:** `main` at `b34ae18b64b9292f9b014b708e5123a68e4dcf5b`  
**Specification branch:** `docs/a1-master-blueprint-v0.1`  
**Product:** MYFIN  
**Intelligence identity:** IROKA

## Purpose

This directory contains the working A1 product and architecture blueprint. It translates the approved product decisions into reviewable requirements and technical boundaries. It is a proposal, not evidence that the current repository already implements these capabilities.

## Documents

| Document | Purpose | Status |
|---|---|---|
| [Master blueprint](MASTER-BLUEPRINT.md) | Product scope, principles, release strategy and acceptance gates | Draft v0.1 |
| [Module inventory](MODULE-INVENTORY.md) | Module responsibilities, ownership and dependencies | Draft v0.1 |
| [Database and data ownership](DATABASE-DATA-OWNERSHIP.md) | Logical data model, tenant isolation, ledger invariants and lifecycle rules | Draft v0.1 |
| [API–IROKA integration contracts](API-IROKA-INTEGRATION-CONTRACTS.md) | API schemas, scopes, consent, events, revocation, idempotency and failure handling | Draft v0.1 |
| [Security, identity, authorization and privacy](SECURITY-IDENTITY-AUTHORIZATION-PRIVACY.md) | Authentication, MFA, tenant isolation, roles, sessions, encryption, audit and privacy | Draft v0.1 |
| [A1 cross-document review](CROSS-DOCUMENT-REVIEW.md) | Consistency findings, open decisions and A1 closure sequence | Review completed; findings open |
| [A2 read-only security repository audit](../a2/READ-ONLY-SECURITY-REPOSITORY-AUDIT.md) | Source-backed inventory status and evidence gaps for identity, database, auth, authorization, IROKA, sessions and audit | Corrected source-backed partial audit; MYFIN identity/session and production IROKA integration gaps remain |

## Product direction

MYFIN is a global-ready financial platform with Ethiopia as the first localization priority. It serves individuals, small and medium businesses, and larger organizations through a shared financial foundation. IROKA is the integrated intelligence identity. MYFIN remains authoritative for permissions, approvals, accounting records and financial posting.

## Non-negotiable boundaries

1. One authoritative posting pathway and one authoritative ledger.
2. Every posted journal is balanced and immutable; corrections use reversals or adjustment entries.
3. Tenant and organization boundaries apply to reads, writes, jobs, exports, search, analytics and AI retrieval.
4. IROKA can analyze and propose but cannot grant itself permissions, approve its own proposals or post directly.
5. Offline financial operations remain pending until server-side validation and authorization succeed.
6. External providers communicate through versioned adapters and cannot bypass MYFIN controls.
7. No paid service, subscription, API or top-up is activated for development without separate explicit approval.
8. No production deployment is authorized by these documents.

## Review and freeze process

A1 is not complete until the product, architecture, data, accounting, security, IROKA, compliance, platform and operations specifications have been cross-reviewed; contradictions and critical risks are resolved or explicitly accepted; acceptance criteria are testable; and an explicit versioned freeze decision is recorded.

A2 repository assessment must compare this proposed architecture with the actual codebase before implementation plans are treated as repository facts.
