import { describe, expect, it, vi } from "vitest";
import { createMyfinApiHandler, type MyfinBackendServices } from "../src/platform/http-api.js";

function services(): MyfinBackendServices {
  return {
    register: vi.fn(async () => ({ challengeId: "verify-1", maskedDestination: "p***@example.com", expiresAt: "2026-12-13T07:00:00.000Z" })),\n    verifyEmail: vi.fn(async () => ({ profile: { userId: "u1", email: "person@example.com", displayName: "Person", phoneE164: null, locale: "en-ET" as const, accountKind: "personal" as const, createdAt: "2026-12-13T00:00:00.000Z" }, session: { accessToken: "a".repeat(32), accessTokenExpiresAt: "2026-12-13T01:00:00.000Z", refreshToken: "r".repeat(32), sessionId: "s1" } })),    register: vi.fn(async () => ({ challengeId: "verify-1", maskedDestination: "p***@example.com", expiresAt: "2026-12-13T07:00:00.000Z" })),
    verifyEmail: vi.fn(async () => ({ profile: { userId: "u1", email: "person@example.com", displayName: "Person", phoneE164: null, locale: "en-ET" as const, accountKind: "personal" as const, createdAt: "2026-12-13T00:00:00.000Z" }, session: { accessToken: "a".repeat(32), accessTokenExpiresAt: "2026-12-13T01:00:00.000Z", refreshToken: "r".repeat(32), sessionId: "s1" } })), 
