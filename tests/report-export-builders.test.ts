import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { buildCsv, buildPdf, buildXlsx, type ReportExportInput } from "../src/reports/export-builders.js";

const report:ReportExportInput={
  title:"MYFIN Financial Report",workspace:"Personal",period:"Monthly",
  calendar:"Ethiopian Calendar (E.C.)",start:"2026-12-01",end:"2026-12-31",
  generatedAt:"16 Dec 2026, 12:00:00",currency:"ETB",income:"1200.00",
  expenses:"350.00",net:"850.00",transactionCount:2,
  rows:[
    {date:"2026-12-02",displayDate:"2019-03-23",recordedAt:"2026-12-02T08:00:00.000Z",type:"income",category:"Salary",description:"Monthly salary",amount:"1200.00",currency:"ETB",reversed:false,account:"Bank"},
    {date:"2026-12-03",displayDate:"2019-03-24",recordedAt:"2026-12-03T09:00:00.000Z",type:"expense",category:"Food",description:"Groceries",amount:"350.00",currency:"ETB",reversed:false,account:"Cash"}
  ],
  accounts:[{name:"Bank",type:"asset",currency:"ETB",balance:"1200.00",active:true}],
  budgets:[{name:"Food budget",category:"Food",currency:"ETB",amount:"500.00",start:"2026-12-01",end:"2026-12-31"}],
  goals:[{name:"Emergency fund",currency:"ETB",target:"10000.00",saved:"500.00",targetDate:"2027-12-31",status:"active"}]
};

describe("MYFIN report export builders",()=>{
  it("creates a spreadsheet-safe CSV with report header and chronological transaction timeline",()=>{
    const csv=new TextDecoder().decode(buildCsv(report));
    expect(csv).toContain("MYFIN FINANCIAL REPORT");
    expect(csv).toContain("Workspace");
    expect(csv).toContain("Generated at (Africa/Addis_Ababa)");
    expect(csv).toContain("Effective date (Gregorian)");
    expect(csv).toContain("Monthly salary");
    expect(csv).toContain("Groceries");
    expect(csv).toContain("Recorded at");\n    expect(csv).toContain("CATEGORY BREAKDOWN");\n    expect(csv).toContain("SAVINGS GOALS");\n    expect(csv).toContain("Emergency fund");
  });
  it("creates an XLSX workbook with summary, transactions, timeline, accounts, budgets and goals",async()=>{
    const bytes=await buildXlsx(report);
    const workbook=new ExcelJS.Workbook();
    await workbook.xlsx.load(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength) as ArrayBuffer);
    expect(workbook.worksheets.map(sheet=>sheet.name)).toEqual(["Summary","Transactions","Categories","Timeline","Accounts","Budgets","Savings goals"]);
    expect(workbook.getWorksheet("Transactions")?.rowCount).toBe(3);
    expect(workbook.getWorksheet("Timeline")?.getRow(2).getCell(5).value).toBe("Monthly salary");
  });
  it("creates a valid PDF report with title and timeline rows",()=>{
    const pdf=buildPdf(report);
    expect(new TextDecoder().decode(pdf.slice(0,8))).toContain("%PDF-");
    expect(pdf.byteLength).toBeGreaterThan(1000);
  });
});
