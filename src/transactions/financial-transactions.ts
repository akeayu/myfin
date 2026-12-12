import { currencyCode } from "../domain/money.js";
import type { AccountRecord } from "../accounts/account-repository.js";
import { postJournalEntry, type LedgerRepository, type PostingResult } from "../ledger/posting-service.js";
import type { CalendarSystem } from "../ledger/ledger.js";
import type { SqliteAccountRepository } from "../accounts/account-repository.js";

export type FinancialTransactionType = "income" | "expense" | "transfer";
export interface FinancialTransactionInput {
  readonly id: string;
  readonly entityId: string;
  readonly idempotencyKey: string;
  readonly type: FinancialTransactionType;
  readonly amountMinor: bigint;
  readonly currency: string;
  readonly debitAccountId: string;
  readonly creditAccountId: string;
  readonly effectiveDate: string;
  readonly recordedAt: string;
  readonly calendarSystem: CalendarSystem;
  readonly calendarAlgorithmVersion: string;
  readonly sourceReference: string;
  readonly description: string;
}

function required(value: string, field: string): void {
  if (!value.trim()) throw new Error(field + " is required.");
}
function assertAccount(account: AccountRecord | null, input: FinancialTransactionInput, side: string): AccountRecord {
  if (!account || account.entityId !== input.entityId) throw new Error(side + " account does not belong to this entity.");
  if (!account.isActive) throw new Error(side + " account is inactive.");
  if (account.currency !== input.currency) throw new Error(side + " account currency does not match the transaction.");
  return account;
}
function assertAccountTypes(type: FinancialTransactionType, debit: AccountRecord, credit: AccountRecord): void {
  const valid = type === "income"
    ? debit.accountType === "asset" && credit.accountType === "income"
    : type === "expense"
      ? debit.accountType === "expense" && credit.accountType === "asset"
      : debit.accountType === "asset" && credit.accountType === "asset";
  if (!valid) {
    throw new Error(type + " transaction uses incompatible debit/credit account types.");
  }
}

/**
 * Maps user-level income, expense, and transfer commands to balanced double-entry
 * journals. Account ownership, activity, currency and type are checked before
 * posting; the ledger repository rechecks ownership/activity inside its write
 * transaction and enforces idempotency and immutable posting.
 */
export async function recordFinancialTransaction(
  input: FinancialTransactionInput,
  accounts: SqliteAccountRepository,
  ledger: LedgerRepository,
  now: () => string = () => new Date().toISOString()
): Promise<PostingResult> {
  required(input.id, "Transaction ID");
  required(input.entityId, "Entity ID");
  required(input.idempotencyKey, "Idempotency key");
  required(input.sourceReference, "Source reference");
  required(input.description, "Description");
  if (!["income", "expense", "transfer"].includes(input.type)) throw new Error("Unsupported transaction type.");
  if (input.amountMinor <= 0n) throw new Error("Transaction amount must be positive.");
  if (input.amountMinor > (1n << 63n) - 1n) throw new Error("Transaction amount exceeds SQLite signed 64-bit INTEGER range.");
  const currency = currencyCode(input.currency);
  if (input.debitAccountId === input.creditAccountId) throw new Error("Debit and credit accounts must be different.");

  const debit = assertAccount(accounts.get(input.entityId, input.debitAccountId), input, "Debit");
  const credit = assertAccount(accounts.get(input.entityId, input.creditAccountId), input, "Credit");
  assertAccountTypes(input.type, debit, credit);

  return postJournalEntry({
    id: input.id,
    entityId: input.entityId,
    idempotencyKey: input.idempotencyKey,
    effectiveDate: input.effectiveDate,
    recordedAt: input.recordedAt,
    calendarSystem: input.calendarSystem,
    calendarAlgorithmVersion: input.calendarAlgorithmVersion,
    sourceReference: input.sourceReference,
    lines: [
      { accountId: debit.id, currency, debitMinor: input.amountMinor, creditMinor: 0n, memo: input.description.trim() },
      { accountId: credit.id, currency, debitMinor: 0n, creditMinor: input.amountMinor, memo: input.description.trim() }
    ]
  }, ledger, now);
}
