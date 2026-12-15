import { describe, expect, it, vi } from "vitest";
import { AndroidLocalOwnerVault, type NativeOwnerVaultPort } from "../src/security/android-owner-vault.js";
import type { LocalOwnerSession } from "../src/platform/local-runtime-contracts.js";

const active: LocalOwnerSession = {
  owner: { ownerId: "owner-1", displayName: "Local Owner", locale: "en", createdAt: "2026-12-14T00:00:00.000Z" },
  issuedAt: "2026-12-14T00:00:00.000Z",
  expiresAt: "2026-12-14T12:00:00.000Z"
};
function fake(): NativeOwnerVaultPort {
  return {
    hasOwner: vi.fn(async () => ({ hasOwner: false })),
    enroll: vi.fn(async () => active),
    unlock: vi.fn(async () => active),
    currentSession: vi.fn(async () => ({ session: active })),
    isUnlocked: vi.fn(async () => ({ unlocked: true })),
    lock: vi.fn(async () => ({ locked: true })),
    recordAcceptanceMarker: vi.fn(async () => undefined)
  };
}
describe("Android local owner bridge", () => {
  it("reports clean installation without inventing an owner", async () => {
    const native = fake();
    expect(await new AndroidLocalOwnerVault(native).hasOwner()).toBe(false);
  });
  it("passes enrollment credentials only to the native enrollment call", async () => {
    const native = fake(), vault = new AndroidLocalOwnerVault(native);
    await vault.enroll({ displayName: "Local Owner", locale: "en", unlockCredential: "strong-passphrase" });
    expect(native.enroll).toHaveBeenCalledWith({ displayName: "Local Owner", locale: "en", credential: "strong-passphrase" });
    expect(native.currentSession).not.toHaveBeenCalled();
  });
  it("rejects a wrong owner identity and immediately locks the native vault", async () => {
    const native = fake();
    await expect(new AndroidLocalOwnerVault(native).unlock({ ownerId: "different-owner", unlockCredential: "strong-passphrase" })).rejects.toThrow(/does not match/);
    expect(native.lock).toHaveBeenCalledOnce();
  });
  it("rejects an incorrect credential without creating a session", async () => {
    const native = fake();
    native.unlock = vi.fn(async () => { throw new Error("Unable to unlock MYFIN."); });
    native.currentSession = vi.fn(async () => ({ session: null }));
    native.isUnlocked = vi.fn(async () => ({ unlocked: false }));
    const vault = new AndroidLocalOwnerVault(native);
    await expect(vault.unlock({ ownerId: "", unlockCredential: "wrong-passphrase" })).rejects.toThrow(/Unable to unlock/);
    expect(await vault.currentSession()).toBeNull();
    expect(await vault.isUnlocked()).toBe(false);
  });
  it("requires unlock again after process restart and clears session on explicit lock", async () => {
    const native = fake();
    native.currentSession = vi.fn(async () => ({ session: null }));
    native.isUnlocked = vi.fn(async () => ({ unlocked: false }));
    const vault = new AndroidLocalOwnerVault(native);
    expect(await vault.currentSession()).toBeNull();
    expect(await vault.isUnlocked()).toBe(false);
    await vault.lock();
    expect(native.lock).toHaveBeenCalledOnce();
  });
});
