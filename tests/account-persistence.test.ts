import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { readFile } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import { applyMigrations, type SqliteDatabase } from "../src/storage/sqlite.js";
import { SqliteAccountRepository } from "../src/accounts/account-repository.js";

describe("durable account lifecycle", () => {
  let native: DatabaseSync;
  let db: SqliteDatabase;
  let accounts: SqliteAccountRepository;
  beforeEach(async () => {
    native = new DatabaseSync(":memory:");
    db = native as unknown as SqliteDatabase;
    const migrations = await Promise.all([
      "001_finance_and_outbox.sql", "002_outbox_leases.sql", "003_account_lifecycle.sql"
    ].map(async id => ({ id, sql: await readFile(new URL("../migrations/" + id, import.meta.url), "utf8") })));
    expect(applyMigrations(db, migrations)).toHaveLength(3);
    db.prepare("INSERT INTO entities(id,display_name,base_currency,created_at) VALUES('owner-a','Owner A','ETB','2026-12-01T00:00:00Z'),('owner-b','Owner B','ETB','2026-12-01T00:00:00Z')").run();
    accounts = new SqliteAccountRepository(db);
  });
  afterEach(() => native.close());

  const input = (id: string, entityId = "owner-a") => ({
    id, entityId, code: "1000", name: "Cash", accountType: "asset" as const,
    currency: "ETB", createdAt: "2026-12-01T10:00:00Z"
  });

  it("persists and retrieves accounts only within their owning entity", () => {
    const created = accounts.create(input("cash-a"));
    expect(created).toMatchObject({ id: "cash-a", entityId: "owner-a", isActive: true });
    expect(accounts.get("owner-b", "cash-a")).toBeNull();
    expect(accounts.list("owner-b")).toHaveLength(0);
  });

  it("rejects duplicate account codes within one entity but permits them across entities", () => {
    accounts.create(input("cash-a"));
    expect(() => accounts.create(input("cash-a2"))).toThrow();
    expect(accounts.create(input("cash-b", "owner-b")).entityId).toBe("owner-b");
  });

  it("validates currency, type, identifiers and explicit-offset timestamps", () => {
    expect(() => accounts.create({ ...input("bad"), currency: "ET" })).toThrow(/currency/i);
    expect(() => accounts.create({ ...input("bad-type"), accountType: "wallet" as never })).toThrow(/account type/i);
    expect(() => accounts.create({ ...input("bad-time"), createdAt: "2026-12-01T10:00:00" })).toThrow(/timestamp/i);
    expect(() => accounts.create({ ...input("blank"), name: "  " })).toThrow(/name is required/i);
  });

  it("deactivates without deleting history and excludes inactive accounts by default", () => {
    accounts.create(input("cash-a"));
    expect(accounts.deactivate("owner-a", "cash-a")).toBe(true);
    expect(accounts.deactivate("owner-a", "cash-a")).toBe(false);
    expect(accounts.list("owner-a")).toHaveLength(0);
    expect(accounts.list("owner-a", true)).toMatchObject([{ id: "cash-a", isActive: false }]);
    expect(() => db.prepare("DELETE FROM accounts WHERE id='cash-a'").run()).toThrow(/cannot be deleted/i);
  });

  it("prevents changes to account identity fields after creation", () => {
    accounts.create(input("cash-a"));
    expect(() => db.prepare("UPDATE accounts SET currency='USD' WHERE id='cash-a'").run()).toThrow(/identity fields are immutable/i);
    expect(() => db.prepare("UPDATE accounts SET code='9999' WHERE id='cash-a'").run()).toThrow(/identity fields are immutable/i);
  });
});
