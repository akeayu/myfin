import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { readFile } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import { SqliteAccountRepository } from "../src/accounts/account-repository.js";
import { recordFinancialTransaction, type FinancialTransactionInput } from "../src/transactions/financial-transactions.js";
import { applyMigrations, SqliteLedgerRepository, type SqliteDatabase } from "../src/storage/sqlite.js";

describe("account-to-transaction integration", () => {
  let native: DatabaseSync;
  let db: SqliteDatabase;
  let accounts: SqliteAccountRepository;
  let ledger: SqliteLedgerRepository;

  beforeEach(async () => {
    native = new DatabaseSync(":memory:");
    db = native as unknown as SqliteDatabase;
    const migrations = await Promise.all([
      "001_finance_and_outbox.sql", "002_outbox_leases.sql", "003_account_lifecycle.sql"
    ].map(async id => ({ id, sql: await readFile(new URL("../migrations/" + id, import.meta.url), "utf8") })));
    expect(applyMigrations(db, migrations)).toHaveLength(3);
    db.prepare("INSERT INTO entities(id,display_name,base_currency,created_at) VALUES('owner-a','Owner A','ETB','2026-12-01T00:00:00Z'),('owner-b','Owner B','ETB','2026-12-01T00:00:00Z')").run();
    accounts = new SqliteAccountRepository(db);
    ledger = new SqliteLedgerRepository(db);
    const create = (id: string, entityId: string, code: string, type: "asset" | "income" | "expense") =>
      accounts.create({ id, entityId, code, name: code, accountType: type, currency: "ETB", createdAt: "2026-12-01T00:00:00Z" });
    create("cash", "owner-a", "1000", "asset");
    create("savings", "owner-a", "1010", "asset");
    create("income", "owner-a", "4000", "income");
    create("expense", "owner-a", "5000", "expense");
    create("other-cash", "owner-b", "1000", "asset");
  });
  afterEach(() => native.close());

  const command = (overrides: Partial<FinancialTransactionInput> = {}): FinancialTransactionInput => ({
    id: "tx-income-1", entityId: "owner-a", idempotencyKey: "tx-idem-1",
    type: "income", amountMinor: 12500n, currency: "ETB",
    debitAccountId: "cash", creditAccountId: "income",
    effectiveDate: "2026-12-01", recordedAt: "2026-12-01T10:00:00Z",
    calendarSystem: "GREGORIAN", calendarAlgorithmVersion: "ec-gc-1",
    sourceReference: "receipt-001", description: "Consulting payment",
    ...overrides
  });

  it("posts income as debit to asset and credit to income, preserving the transaction memo", async () => {
    const result = await recordFinancialTransaction(command(), accounts, ledger, () => "2026-12-01T10:01:00Z");
    expect(result.status).toBe("posted");
    expect(result.entry.lines).toMatchObject([
      { accountId: "cash", debitMinor: 12500n, creditMinor: 0n, memo: "Consulting payment" },
      { accountId: "income", debitMinor: 0n, creditMinor: 12500n, memo: "Consulting payment" }
    ]);
    expect(db.prepare("SELECT status FROM journal_entries WHERE id='tx-income-1'").get()).toMatchObject({ status: "posted" });
  });

  it("posts expenses and transfers with correct double-entry direction", async () => {
    const expense = await recordFinancialTransaction(command({
      id: "tx-expense", idempotencyKey: "idem-expense", type: "expense",
      debitAccountId: "expense", creditAccountId: "cash", sourceReference: "bill-1"
    }), accounts, ledger);
    expect(expense.entry.lines).toMatchObject([
      { accountId: "expense", debitMinor: 12500n, creditMinor: 0n },
      { accountId: "cash", debitMinor: 0n, creditMinor: 12500n }
    ]);
    const transfer = await recordFinancialTransaction(command({
      id: "tx-transfer", idempotencyKey: "idem-transfer", type: "transfer",
      debitAccountId: "savings", creditAccountId: "cash", sourceReference: "transfer-1"
    }), accounts, ledger);
    expect(transfer.entry.lines).toMatchObject([
      { accountId: "savings", debitMinor: 12500n, creditMinor: 0n },
      { accountId: "cash", debitMinor: 0n, creditMinor: 12500n }
    ]);
  });

  it("returns the original posted journal for an identical retry and rejects changed payload reuse", async () => {
    const first = await recordFinancialTransaction(command(), accounts, ledger);
    const duplicate = await recordFinancialTransaction(command(), accounts, ledger);
    expect(duplicate.status).toBe("duplicate");
    expect(duplicate.entry.contentHash).toBe(first.entry.contentHash);
    await expect(recordFinancialTransaction(command({ amountMinor: 13000n }), accounts, ledger))
      .rejects.toThrow(/different journal payload/i);
  });

  it("rejects entity-crossing, inactive, wrong-currency and incompatible account types", async () => {
    await expect(recordFinancialTransaction(command({ debitAccountId: "other-cash" }), accounts, ledger))
      .rejects.toThrow(/does not belong to this entity/i);
    accounts.deactivate("owner-a", "cash");
    await expect(recordFinancialTransaction(command(), accounts, ledger)).rejects.toThrow(/inactive/i);
    accounts.create({ id: "usd-cash", entityId: "owner-a", code: "1020", name: "USD Cash", accountType: "asset", currency: "USD", createdAt: "2026-12-01T00:00:00Z" });
    await expect(recordFinancialTransaction(command({ debitAccountId: "usd-cash" }), accounts, ledger)).rejects.toThrow(/currency/i);
    await expect(recordFinancialTransaction(command({ type: "expense", debitAccountId: "savings", creditAccountId: "expense" }), accounts, ledger))
      .rejects.toThrow(/incompatible/i);
  });

  it("rejects zero/negative values, same-account postings, and malformed currency", async () => {
    await expect(recordFinancialTransaction(command({ amountMinor: 0n }), accounts, ledger)).rejects.toThrow(/positive/i);
    await expect(recordFinancialTransaction(command({ amountMinor: -1n }), accounts, ledger)).rejects.toThrow(/positive/i);
    await expect(recordFinancialTransaction(command({ amountMinor: 1n << 63n }), accounts, ledger)).rejects.toThrow(/64-bit/i);
    await expect(recordFinancialTransaction(command({ creditAccountId: "cash" }), accounts, ledger)).rejects.toThrow(/different/i);
    await expect(recordFinancialTransaction(command({ currency: "ET" }), accounts, ledger)).rejects.toThrow(/currency/i);
  });
});
