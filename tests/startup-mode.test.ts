import { describe, expect, it } from "vitest";
import { canInitializeLocalFinanceDatabase, resolveMyfinStartupMode } from "../src/platform/startup-mode.js";
import { niwayAcceptanceFixtureDatabasePlan } from "../src/security/niway-acceptance-fixture-plan.js";

describe("MYFIN Android startup mode", () => {
  it("defaults to local-first when no build flag is supplied", () => {
    expect(resolveMyfinStartupMode(undefined)).toBe("local-first");
  });

  it("keeps local-first enabled for an explicit release flag", () => {
    expect(resolveMyfinStartupMode("1")).toBe("local-first");
  });

  it("requires an explicit zero to select remote-auth compatibility", () => {
    expect(resolveMyfinStartupMode("0")).toBe("remote-auth-compatibility");
  });

  it("fails closed to local-first for unrecognized build values", () => {
    expect(resolveMyfinStartupMode("true")).toBe("local-first");
    expect(resolveMyfinStartupMode("false")).toBe("local-first");
    expect(resolveMyfinStartupMode("")).toBe("local-first");
  });
});


describe("NIWAY local finance database startup gate", () => {
  it("does not open finance storage on a fresh install before an explicit choice", () => {
    expect(canInitializeLocalFinanceDatabase({ ownerUnlocked: false, migrationStatus: null })).toBe(false);
  });
  it("does not open finance storage while an import is pending or interrupted", () => {
    expect(canInitializeLocalFinanceDatabase({ ownerUnlocked: true, migrationStatus: "IMPORTING" })).toBe(false);
  });
  it("requires an unlocked owner after an explicit fresh-start choice", () => {
    expect(canInitializeLocalFinanceDatabase({ ownerUnlocked: false, migrationStatus: "SKIPPED" })).toBe(false);
    expect(canInitializeLocalFinanceDatabase({ ownerUnlocked: true, migrationStatus: "SKIPPED" })).toBe(true);
  });
  it("opens a promoted import only when every journaled database is present", () => {
    expect(canInitializeLocalFinanceDatabase({ ownerUnlocked: true, migrationStatus: "PROMOTED", promotedDatabasesMissing: false })).toBe(true);
    expect(canInitializeLocalFinanceDatabase({ ownerUnlocked: true, migrationStatus: "PROMOTED", promotedDatabasesMissing: true })).toBe(false);
  });
  it("fails closed for rollback and unknown decision states", () => {
    expect(canInitializeLocalFinanceDatabase({ ownerUnlocked: true, migrationStatus: "ROLLED_BACK" })).toBe(false);
    expect(canInitializeLocalFinanceDatabase({ ownerUnlocked: true, migrationStatus: null })).toBe(false);
  });
});
describe("NIWAY acceptance fixture database isolation", () => {
  it("uses disposable source names rather than finance target databases before user choice", () => {
    const plan = niwayAcceptanceFixtureDatabasePlan();
    expect(plan).toHaveLength(2);
    expect(plan.map(item => item.targetDatabase)).toEqual([
      "myfin_finance_v2",
      "myfin_business_0123456789abcdef0123456789abcdef"
    ]);
    for (const item of plan) {
      expect(item.sourceDatabase).not.toBe(item.targetDatabase);
      expect(item.sourceDatabase).toMatch(/^niway_acceptance_.*_source$/);
      expect(plan.map(entry => entry.targetDatabase)).not.toContain(item.sourceDatabase);
    }
  });
});
