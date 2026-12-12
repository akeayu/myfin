import { postJournalEntry } from "../ledger/posting-service.js";
import type { JournalEntryInput, PostedJournalEntry } from "../ledger/ledger.js";
import type { AsyncSqliteDatabase } from "../storage/capacitor.js";
import { currencyCode, parseDecimalAmount } from "../domain/money.js";

export type FinanceEntity = "personal" | "business";
export type FinanceAccountType = "asset" | "liability" | "equity" | "income" | "expense";
export interface FinanceAccount {
  readonly id: string; readonly entityId: string; readonly code: string; readonly name: string;
  readonly accountType: FinanceAccountType; readonly currency: string; readonly isActive: boolean;
}
export interface FinanceTransaction {
  readonly id: string; readonly entityId: string; readonly type: "income" | "expense";
  readonly amountMinor: string; readonly currency: string; readonly effectiveDate: string;
  readonly recordedAt: string; readonly accountId: string; readonly category: string; readonly note: string;
}
const NOW = () => new Date().toISOString();
const ID = () => globalThis.crypto.randomUUID();
const ENTITIES: readonly { id: FinanceEntity; name: string }[] = [
  { id: "personal", name: "የግል ፋይናንስ" },
  { id: "business", name: "የንግድ ፋይናንስ" }
];

export class FinanceService {
  constructor(private readonly db: AsyncSqliteDatabase) {}

  async initialize(): Promise<void> {
    for (const entity of ENTITIES) {
      const existing = await this.db.query<{ id: string }>("SELECT id FROM entities WHERE id=?", [entity.id]);
      if (!existing.length) {
        await this.db.run("INSERT INTO entities(id,display_name,base_currency,created_at) VALUES(?,?,?,?)",
          [entity.id, entity.name, "ETB", NOW()]);
      }
      const count = await this.db.query<{ count: number }>("SELECT COUNT(*) AS count FROM accounts WHERE entity_id=?", [entity.id]);
      if (Number(count[0]?.count ?? 0) === 0) {
        const defaults: readonly [string,string,string,FinanceAccountType][] = [
          ["1000", "ጥሬ ገንዘብ", "ETB", "asset"],
          ["4000", "ገቢ", "ETB", "income"],
          ["5000", "ወጪ", "ETB", "expense"],
          ["3000", "የመነሻ ካፒታል", "ETB", "equity"]
        ];
        for (const [code,name,currency,type] of defaults) {
          await this.db.run("INSERT INTO accounts(id,entity_id,code,name,account_type,currency,is_active,created_at) VALUES(?,?,?,?,?,?,1,?)",
            [ID(), entity.id, code, name, type, currency, NOW()]);
        }
      }
    }
  }

  async listAccounts(entityId: FinanceEntity): Promise<readonly FinanceAccount[]> {
    return this.db.query<FinanceAccount>(
      "SELECT id,entity_id AS entityId,code,name,account_type AS accountType,currency,is_active AS isActive FROM accounts WHERE entity_id=? AND is_active=1 ORDER BY code",
      [entityId]
    );
  }

  async createAccount(input: { entityId: FinanceEntity; name: string; accountType: FinanceAccountType; currency?: string }): Promise<FinanceAccount> {
    const name = input.name.trim();
    if (name.length < 2 || name.length > 80) throw new Error("Account name must contain 2–80 characters.");
    const currency = currencyCode(input.currency ?? "ETB");
    const validTypes: readonly string[] = ["asset","liability","equity","income","expense"];
    if (!validTypes.includes(input.accountType)) throw new Error("Unsupported account type.");
    const existing = await this.db.query<{ code: string }>("SELECT code FROM accounts WHERE entity_id=? ORDER BY code DESC LIMIT 1", [input.entityId]);
    const nextCode = String(Math.max(1000, Number(existing[0]?.code ?? 999) + 1));
    const account: FinanceAccount = { id: ID(), entityId: input.entityId, code: nextCode, name, accountType: input.accountType, currency, isActive: true };
    await this.db.run("INSERT INTO accounts(id,entity_id,code,name,account_type,currency,is_active,created_at) VALUES(?,?,?,?,?,?,1,?)",
      [account.id, account.entityId, account.code, account.name, account.accountType, account.currency, NOW()]);
    return account;
  }

  async recordTransaction(input: {
    entityId: FinanceEntity; type: "income" | "expense"; amount: string; currency?: string;
    accountId: string; category: string; note?: string; effectiveDate?: string;
  }): Promise<PostedJournalEntry> {
    const currency = currencyCode(input.currency ?? "ETB");
    const amount = parseDecimalAmount(input.amount, currency);
    if (amount.minorUnits <= 0n) throw new Error("Transaction amount must be greater than zero.");
    const accountRows = await this.db.query<{ id: string; account_type: string; currency: string }>(
      "SELECT id,account_type,currency FROM accounts WHERE id=? AND entity_id=? AND is_active=1",
      [input.accountId, input.entityId]
    );
    const cash = accountRows[0];
    if (!cash || cash.account_type !== "asset" || cash.currency !== currency) {
      throw new Error("Choose an active asset account in the selected workspace and currency.");
    }
    const counterpartType = input.type === "income" ? "income" : "expense";
    const counterpartRows = await this.db.query<{ id: string }>(
      "SELECT id FROM accounts WHERE entity_id=? AND account_type=? AND currency=? AND is_active=1 ORDER BY code LIMIT 1",
      [input.entityId, counterpartType, currency]
    );
    if (!counterpartRows[0]) throw new Error("The default " + counterpartType + " account is missing.");
    const now = NOW();
    const entry: JournalEntryInput = {
      id: ID(), entityId: input.entityId, idempotencyKey: ID(),
      effectiveDate: input.effectiveDate ?? now.slice(0,10), recordedAt: now,
      calendarSystem: "GREGORIAN", calendarAlgorithmVersion: "ec-gc-1",
      sourceReference: "MYFIN_UI:" + JSON.stringify({ type: input.type, category: input.category.trim().slice(0,60), note: (input.note ?? "").trim().slice(0,120) }),
      lines: input.type === "income" ? [
        { accountId: cash.id, currency, debitMinor: amount.minorUnits, creditMinor: 0n, memo: input.category },
        { accountId: counterpartRows[0].id, currency, debitMinor: 0n, creditMinor: amount.minorUnits, ...(input.note ? { memo: input.note } : {}) }
      ] : [
        { accountId: counterpartRows[0].id, currency, debitMinor: amount.minorUnits, creditMinor: 0n, memo: input.category },
        { accountId: cash.id, currency, debitMinor: 0n, creditMinor: amount.minorUnits, ...(input.note ? { memo: input.note } : {}) }
      ]
    };
    const result = await postJournalEntry(entry, {
      transaction: work => this.db.transaction(async connection => work({
        findPostedByIdempotencyKey: async (entityId,key) => {
          const rows = await connection.query<any>("SELECT id,entity_id,idempotency_key,effective_date,recorded_at,calendar_system,calendar_algorithm_version,source_reference,posted_at,content_hash,reverses_entry_id FROM journal_entries WHERE entity_id=? AND idempotency_key=? AND status='posted'", [entityId,key]);
          if (!rows[0]) return null;
          return this.readPosted(connection, rows[0]);
        },
        findPostedById: async id => {
          const rows = await connection.query<any>("SELECT id,entity_id,idempotency_key,effective_date,recorded_at,calendar_system,calendar_algorithm_version,source_reference,posted_at,content_hash,reverses_entry_id FROM journal_entries WHERE id=? AND status='posted'", [id]);
          return rows[0] ? this.readPosted(connection, rows[0]) : null;
        },
        assertAccountsBelongToEntity: async (entityId, lines) => {
          for (const line of lines) {
            const rows = await connection.query<{ id: string }>("SELECT id FROM accounts WHERE id=? AND entity_id=? AND currency=? AND is_active=1", [line.accountId,entityId,line.currency]);
            if (!rows.length) throw new Error("Account is missing, inactive, or outside this workspace.");
          }
        },
        insertPostedEntry: async posted => {
          await connection.run("INSERT INTO journal_entries(id,entity_id,idempotency_key,effective_date,recorded_at,calendar_system,calendar_algorithm_version,source_reference,reverses_entry_id,status,posted_at,content_hash) VALUES(?,?,?,?,?,?,?,?,?,'draft',NULL,NULL)",
            [posted.id,posted.entityId,posted.idempotencyKey,posted.effectiveDate,posted.recordedAt,posted.calendarSystem,posted.calendarAlgorithmVersion,posted.sourceReference,posted.reversesEntryId ?? null]);
          for (const [index,line] of posted.lines.entries()) {
            await connection.run("INSERT INTO journal_lines(id,journal_entry_id,entity_id,account_id,currency,debit_minor,credit_minor,memo) VALUES(?,?,?,?,?,?,?,?)",
              [posted.id+":"+index,posted.id,posted.entityId,line.accountId,line.currency,line.debitMinor,line.creditMinor,line.memo ?? null]);
          }
          const updated = await connection.run("UPDATE journal_entries SET status='posted',posted_at=?,content_hash=? WHERE id=? AND status='draft'", [posted.postedAt,posted.contentHash,posted.id]);
          if (updated.changes !== 1) throw new Error("Journal posting did not commit exactly one entry.");
        }
      }))
    });
    return result.entry;
  }

  async listTransactions(entityId: FinanceEntity): Promise<readonly FinanceTransaction[]> {
    const rows = await this.db.query<any>(
      "SELECT id,entity_id,effective_date,recorded_at,source_reference FROM journal_entries WHERE entity_id=? AND status='posted' ORDER BY effective_date DESC,recorded_at DESC",
      [entityId]
    );
    const output: FinanceTransaction[] = [];
    for (const row of rows) {
      if (!String(row.source_reference).startsWith("MYFIN_UI:")) continue;
      const metadata = JSON.parse(String(row.source_reference).slice(9)) as { type: "income"|"expense"; category: string; note: string };
      const lines = await this.db.query<any>("SELECT account_id,currency,debit_minor,credit_minor FROM journal_lines WHERE journal_entry_id=? ORDER BY id", [row.id]);
      const cashLine = lines.find((line:any) => (metadata.type === "income" ? Number(line.debit_minor) > 0 : Number(line.credit_minor) > 0));
      const amountLine = lines.find((line:any) => Number(line.debit_minor) > 0 || Number(line.credit_minor) > 0);
      output.push({ id: row.id, entityId, type: metadata.type, amountMinor: String(amountLine?.debit_minor ?? amountLine?.credit_minor ?? "0"),
        currency: String(amountLine?.currency ?? "ETB"), effectiveDate: row.effective_date, recordedAt: row.recorded_at,
        accountId: String(cashLine?.account_id ?? ""), category: metadata.category, note: metadata.note });
    }
    return output;
  }

  private async readPosted(db: AsyncSqliteDatabase, row: any): Promise<PostedJournalEntry> {
    const lines = await db.query<any>("SELECT account_id,currency,CAST(debit_minor AS TEXT) AS debit_minor,CAST(credit_minor AS TEXT) AS credit_minor,memo FROM journal_lines WHERE journal_entry_id=? ORDER BY id", [row.id]);
    return { id:row.id,entityId:row.entity_id,idempotencyKey:row.idempotency_key,effectiveDate:row.effective_date,
      recordedAt:row.recorded_at,calendarSystem:row.calendar_system,calendarAlgorithmVersion:row.calendar_algorithm_version,
      sourceReference:row.source_reference, ...(row.reverses_entry_id ? {reversesEntryId:row.reverses_entry_id} : {}),
      lines:lines.map((line:any)=>({accountId:line.account_id,currency:currencyCode(line.currency),debitMinor:BigInt(line.debit_minor),creditMinor:BigInt(line.credit_minor),...(line.memo?{memo:line.memo}:{})})),
      status:"posted",postedAt:row.posted_at,contentHash:row.content_hash };
  }
}
