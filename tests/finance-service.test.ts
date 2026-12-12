import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DatabaseSync } from "node:sqlite";
import { readFile } from "node:fs/promises";
import { applyMigrations, type SqliteDatabase } from "../src/storage/sqlite.js";
import { FinanceService } from "../src/finance/finance-service.js";
import type { AsyncSqliteDatabase, SqlRunResult, SqlValue } from "../src/storage/capacitor.js";

class AsyncNodeSqlite implements AsyncSqliteDatabase {
  constructor(private readonly native: DatabaseSync) {}
  async execute(sql:string):Promise<void>{this.native.exec(sql);}
  async run(sql:string,values:readonly SqlValue[]=[]):Promise<SqlRunResult>{
    const result=this.native.prepare(sql).run(...values);
    return {changes:Number(result.changes),...(result.lastInsertRowid===undefined?{}:{lastId:Number(result.lastInsertRowid)})};
  }
  async query<T extends object>(sql:string,values:readonly SqlValue[]=[]):Promise<readonly T[]>{
    return this.native.prepare(sql).all(...values) as T[];
  }
  async transaction<T>(work:(db:AsyncSqliteDatabase)=>Promise<T>):Promise<T>{
    this.native.exec("BEGIN IMMEDIATE");
    try{const result=await work(this);this.native.exec("COMMIT");return result;}
    catch(error){try{this.native.exec("ROLLBACK");}catch{}throw error;}
  }
  async close():Promise<void>{this.native.close();}
}

describe("durable finance accounts and transactions",()=>{
  let native:DatabaseSync;
  let service:FinanceService;
  beforeEach(async()=>{
    native=new DatabaseSync(":memory:");
    const db=native as unknown as SqliteDatabase;
    const migrations=await Promise.all(["001_finance_and_outbox.sql","002_outbox_leases.sql"].map(async id=>({
      id,sql:await readFile(new URL("../migrations/"+id,import.meta.url),"utf8")
    })));
    applyMigrations(db,migrations);
    service=new FinanceService(new AsyncNodeSqlite(native));
    await service.initialize();
  });
  afterEach(()=>native.close());

  it("creates separate personal and business account spaces",async()=>{
    const personal=await service.listAccounts("personal");
    const business=await service.listAccounts("business");
    expect(personal.map(x=>x.name)).toContain("ጥሬ ገንዘብ");
    expect(business.map(x=>x.name)).toContain("ጥሬ ገንዘብ");
    const created=await service.createAccount({entityId:"business",name:"Business Bank",accountType:"asset",currency:"ETB"});
    expect(created.entityId).toBe("business");
    expect((await service.listAccounts("personal")).some(x=>x.id===created.id)).toBe(false);
  });

  it("persists balanced income and expense journals and reloads them after service recreation",async()=>{
    const cash=(await service.listAccounts("personal")).find(x=>x.accountType==="asset")!;
    await service.recordTransaction({entityId:"personal",type:"income",amount:"1250.75",accountId:cash.id,category:"Salary",note:"Monthly salary"});
    await service.recordTransaction({entityId:"personal",type:"expense",amount:"125.50",accountId:cash.id,category:"Food",note:"Market"});
    const income= native.prepare("SELECT SUM(debit_minor) AS total FROM journal_lines WHERE account_id=?").get(cash.id) as {total:number};
    expect(income.total).toBe(125075);
    const entries=native.prepare("SELECT COUNT(*) AS count FROM journal_entries WHERE entity_id='personal' AND status='posted'").get() as {count:number};
    expect(entries.count).toBe(2);
    const imbalance=native.prepare("SELECT COUNT(*) AS count FROM (SELECT journal_entry_id,currency,SUM(debit_minor) d,SUM(credit_minor) c FROM journal_lines GROUP BY journal_entry_id,currency HAVING d<>c)").get() as {count:number};
    expect(imbalance.count).toBe(0);
    const reloaded=new FinanceService(new AsyncNodeSqlite(native));
    const transactions=await reloaded.listTransactions("personal");
    expect(transactions).toHaveLength(2);
    expect(transactions.map(x=>x.type).sort()).toEqual(["expense","income"]);
    expect(transactions.find(x=>x.type==="income")?.amountMinor).toBe("125075");
  });

  it("rejects a cash account from another workspace and invalid amounts",async()=>{
    const businessCash=(await service.listAccounts("business")).find(x=>x.accountType==="asset")!;
    await expect(service.recordTransaction({entityId:"personal",type:"income",amount:"1.00",accountId:businessCash.id,category:"Test"}))
      .rejects.toThrow(/choose an active asset account/i);
    const personalCash=(await service.listAccounts("personal")).find(x=>x.accountType==="asset")!;
    await expect(service.recordTransaction({entityId:"personal",type:"expense",amount:"0",accountId:personalCash.id,category:"Test"}))
      .rejects.toThrow(/greater than zero/i);
  });
});
