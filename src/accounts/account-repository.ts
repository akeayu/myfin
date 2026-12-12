import type { SqliteDatabase } from "../storage/sqlite.js";

export type AccountType = "asset" | "liability" | "equity" | "income" | "expense";
export interface AccountInput {
  readonly id: string;
  readonly entityId: string;
  readonly code: string;
  readonly name: string;
  readonly accountType: AccountType;
  readonly currency: string;
  readonly createdAt: string;
}
export interface AccountRecord extends AccountInput {
  readonly isActive: boolean;
}
interface AccountRow {
  id: string; entity_id: string; code: string; name: string; account_type: AccountType;
  currency: string; is_active: number; created_at: string;
}
function required(value: string, field: string): void {
  if (!value.trim()) throw new Error(field + " is required.");
}
function mapAccount(row: AccountRow): AccountRecord {
  return Object.freeze({
    id: row.id, entityId: row.entity_id, code: row.code, name: row.name,
    accountType: row.account_type, currency: row.currency, isActive: row.is_active === 1,
    createdAt: row.created_at
  });
}
const SELECT_ACCOUNT = "SELECT id, entity_id, code, name, account_type, currency, is_active, created_at FROM accounts";

export class SqliteAccountRepository {
  constructor(private readonly db: SqliteDatabase) {
    this.db.exec("PRAGMA foreign_keys = ON");
  }

  create(input: AccountInput): AccountRecord {
    required(input.id, "Account ID");
    required(input.entityId, "Entity ID");
    required(input.code, "Account code");
    required(input.name, "Account name");
    required(input.currency, "Currency");
    if (!/^[A-Z]{3}$/.test(input.currency)) throw new Error("Currency must be a three-letter uppercase code.");
    if (!["asset", "liability", "equity", "income", "expense"].includes(input.accountType)) {
      throw new Error("Unsupported account type.");
    }
    if (Number.isNaN(Date.parse(input.createdAt)) || !/(Z|[+-]\d{2}:\d{2})$/.test(input.createdAt)) {
      throw new Error("Created-at timestamp requires UTC or an explicit offset.");
    }
    this.db.prepare("INSERT INTO accounts(id, entity_id, code, name, account_type, currency, is_active, created_at) VALUES(?,?,?,?,?,?,1,?)")
      .run(input.id, input.entityId, input.code.trim(), input.name.trim(), input.accountType, input.currency, input.createdAt);
    const created = this.get(input.entityId, input.id);
    if (!created) throw new Error("Account creation did not persist.");
    return created;
  }

  get(entityId: string, accountId: string): AccountRecord | null {
    const found = this.db.prepare(SELECT_ACCOUNT + " WHERE entity_id = ? AND id = ?").get(entityId, accountId) as AccountRow | undefined;
    return found ? mapAccount(found) : null;
  }

  list(entityId: string, includeInactive = false): AccountRecord[] {
    required(entityId, "Entity ID");
    const query = SELECT_ACCOUNT + " WHERE entity_id = ?" + (includeInactive ? "" : " AND is_active = 1") + " ORDER BY code, id";
    return (this.db.prepare(query).all(entityId) as AccountRow[]).map(mapAccount);
  }

  deactivate(entityId: string, accountId: string): boolean {
    const result = this.db.prepare("UPDATE accounts SET is_active = 0 WHERE entity_id = ? AND id = ? AND is_active = 1")
      .run(entityId, accountId);
    return result.changes === 1 || result.changes === 1n;
  }
}
