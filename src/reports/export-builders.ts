import ExcelJS from "exceljs";
import { jsPDF } from "jspdf";
import { autoTable } from "jspdf-autotable";

export interface ReportExportRow {
  date: string; displayDate: string; recordedAt: string; type: string; category: string;
  description: string; amount: string; currency: string; reversed: boolean; account: string;
}
export interface ReportExportInput {
  title: string; workspace: string; period: string; calendar: string; start: string; end: string;
  generatedAt: string; currency: string; income: string; expenses: string; net: string;
  transactionCount: number; rows: ReportExportRow[];
  accounts: { name: string; type: string; currency: string; balance: string; active: boolean }[];
  budgets: { name: string; category: string; currency: string; amount: string; start: string; end: string }[];
  goals: { name: string; currency: string; target: string; saved: string; targetDate: string; status: string }[];
}
const commonHeader = (r: ReportExportInput) => [
  ["MYFIN FINANCIAL REPORT", r.title],
  ["Workspace", r.workspace], ["Reporting period", r.period],
  ["Date range (Gregorian)", r.start + " to " + r.end],
  ["Display calendar", r.calendar], ["Generated at (Africa/Addis_Ababa)", r.generatedAt],
  ["Currency", r.currency], ["Total income", r.income], ["Total expenses", r.expenses],
  ["Net movement", r.net], ["Transactions", String(r.transactionCount)]
];
const transactionHeaders = ["Effective date (Gregorian)", "Display date", "Recorded at", "Type", "Category", "Description", "Amount", "Currency", "Account", "Reversed"];
const transactionRows = (r: ReportExportInput) => r.rows.map(x => [x.date,x.displayDate,x.recordedAt,x.type,x.category,x.description,x.amount,x.currency,x.account,x.reversed ? "Yes" : "No"]);
const decimalMinor=(value:string):bigint=>{const negative=value.startsWith("-");const [whole="",fraction=""]=value.replace(/^-/,"").split(".");const units=BigInt(whole||"0")*100n+BigInt((fraction+"00").slice(0,2));return negative?-units:units;};
const minorDecimal=(value:bigint):string=>{const negative=value<0n,absolute=negative?-value:value;return (negative?"-":"")+(absolute/100n).toString()+"."+(absolute%100n).toString().padStart(2,"0");};
export function buildCsv(r: ReportExportInput): Uint8Array {
  const cell=(v:unknown)=>{const s=String(v??"");const safe=/^-?\d+(?:\.\d+)?$/.test(s)?s:/^\s*[=+@-]/.test(s)?"'"+s:s;return '"'+safe.replaceAll('"','""')+'"';};
  const categoryTotals=new Map<string,bigint>();
  for(const row of r.rows){const key=row.type+" | "+row.category;categoryTotals.set(key,(categoryTotals.get(key)??0n)+decimalMinor(row.amount));}
  const lines:unknown[][]=[...commonHeader(r),[],["CATEGORY BREAKDOWN"],["Type","Category","Total","Currency"],...[...categoryTotals.entries()].map(([key,total])=>[...key.split(" | "),minorDecimal(total),r.currency]),[],["TRANSACTION TIMELINE"],transactionHeaders,...transactionRows(r),[],["ACCOUNTS"],["Account","Type","Currency","Balance","Active"],...r.accounts.map(x=>[x.name,x.type,x.currency,x.balance,x.active?"Yes":"No"]),[],["BUDGETS"],["Budget","Category","Currency","Amount","Start","End"],...r.budgets.map(x=>[x.name,x.category,x.currency,x.amount,x.start,x.end]),[],["SAVINGS GOALS"],["Goal","Currency","Target","Saved","Target date","Status"],...r.goals.map(x=>[x.name,x.currency,x.target,x.saved,x.targetDate,x.status])];
  return new TextEncoder().encode("\\uFEFF"+lines.map(x=>Array.isArray(x)?x.join(","):x).join("\\r\\n"));
}
export async function buildXlsx(r: ReportExportInput): Promise<Uint8Array> {
  const workbook=new ExcelJS.Workbook();
  workbook.creator="MYFIN";
  workbook.created=new Date(r.generatedAt);
  const summary=workbook.addWorksheet("Summary");
  summary.addRows(commonHeader(r));
  summary.columns=[{width:32},{width:46}];
  const transactions=workbook.addWorksheet("Transactions");
  transactions.addRow(transactionHeaders);
  transactions.addRows(transactionRows(r));
  transactions.autoFilter={from:"A1",to:"J"+Math.max(1,r.rows.length+1)};
  transactions.views=[{state:"frozen",ySplit:1}];
  transactions.columns=[{width:22},{width:22},{width:28},{width:14},{width:24},{width:40},{width:18},{width:12},{width:30},{width:12}];
  const categoryTotals=new Map<string,bigint>();
  for(const row of r.rows){const key=row.type+" | "+row.category;categoryTotals.set(key,(categoryTotals.get(key)??0n)+decimalMinor(row.amount));}
  const categories=workbook.addWorksheet("Categories");
  categories.addRows([["Type","Category","Total","Currency"],...[...categoryTotals.entries()].map(([key,total])=>[...key.split(" | "),minorDecimal(total),r.currency])]);
  const timeline=workbook.addWorksheet("Timeline");
  timeline.addRows([["Date (Gregorian)","Display date","Recorded at","Event","Description","Amount","Currency","Category","Account","Reversed"],
    ...r.rows.map(x=>[x.date,x.displayDate,x.recordedAt,x.type,x.description,x.amount,x.currency,x.category,x.account,x.reversed?"Yes":"No"])]);
  const accounts=workbook.addWorksheet("Accounts");
  accounts.addRows([["Account","Type","Currency","Balance","Active"],...r.accounts.map(x=>[x.name,x.type,x.currency,x.balance,x.active?"Yes":"No"])]);
  const budgets=workbook.addWorksheet("Budgets");
  budgets.addRows([["Budget","Category","Currency","Budget amount","Start","End"],...r.budgets.map(x=>[x.name,x.category,x.currency,x.amount,x.start,x.end])]);
  const goals=workbook.addWorksheet("Savings goals");
  goals.addRows([["Savings goal","Currency","Target","Saved","Target date","Status"],...r.goals.map(x=>[x.name,x.currency,x.target,x.saved,x.targetDate,x.status])]);
  for(const sheet of workbook.worksheets){
    sheet.getRow(1).font={bold:true,color:{argb:"FFFFFFFF"}};
    sheet.getRow(1).fill={type:"pattern",pattern:"solid",fgColor:{argb:"FF082B34"}};
    sheet.views=[{state:"frozen",ySplit:1}];
    sheet.eachRow(row=>row.eachCell(cell=>{cell.alignment={vertical:"middle",wrapText:true};}));
  }
  const buffer=await workbook.xlsx.writeBuffer();
  return new Uint8Array(buffer);
}
export function buildPdf(r: ReportExportInput): Uint8Array {
  const doc=new jsPDF({orientation:"landscape",unit:"pt",format:"a4"});
  const margin=34;let y=42;
  doc.setFont("helvetica","bold");doc.setFontSize(19);doc.text("MYFIN | FINANCIAL REPORT",margin,y);y+=22;
  doc.setFont("helvetica","normal");doc.setFontSize(9);
  for(const line of [r.title,"Workspace: "+r.workspace+"     Period: "+r.period,
    "Date range (Gregorian): "+r.start+" to "+r.end+"     Display calendar: "+r.calendar,
    "Generated: "+r.generatedAt+" (Africa/Addis_Ababa)     Currency: "+r.currency]){doc.text(line,margin,y);y+=14;}
  y+=8;doc.setFont("helvetica","bold");doc.setFontSize(11);
  doc.text("Income: "+r.income+"     Expenses: "+r.expenses+"     Net movement: "+r.net+"     Transactions: "+r.transactionCount,margin,y);
  y+=18;
  autoTable(doc,{startY:y,head:[["DATE / TIMELINE","RECORDED AT","TYPE","CATEGORY","DESCRIPTION","AMOUNT","CCY","ACCOUNT","REVERSED"]],
    body:r.rows.map(x=>[x.displayDate+" ("+x.date+")",x.recordedAt,x.type,x.category,x.description,x.amount,x.currency,x.account,x.reversed?"Yes":"No"]),
    margin:{left:margin,right:margin,bottom:36},styles:{font:"helvetica",fontSize:7,cellPadding:4,overflow:"linebreak"},
    headStyles:{fillColor:[8,43,52],textColor:255},alternateRowStyles:{fillColor:[241,246,247]},
    didDrawPage:()=>{const pages=doc.getNumberOfPages();doc.setFontSize(8);doc.text("MYFIN • "+r.workspace+" • Page "+pages,margin,doc.internal.pageSize.getHeight()-16);}
  });
  let sectionY=((doc as jsPDF & {lastAutoTable?:{finalY:number}}).lastAutoTable?.finalY??y)+24;
  const section=(title:string,head:string[],body:(string|number)[][])=>{
    if(sectionY>doc.internal.pageSize.getHeight()-90){doc.addPage();sectionY=42;}
    doc.setFont("helvetica","bold");doc.setFontSize(11);doc.text(title,margin,sectionY);
    autoTable(doc,{startY:sectionY+8,head:[head],body,margin:{left:margin,right:margin,bottom:36},
      styles:{font:"helvetica",fontSize:7,cellPadding:4,overflow:"linebreak"},
      headStyles:{fillColor:[8,43,52],textColor:255},alternateRowStyles:{fillColor:[241,246,247]}});
    sectionY=((doc as jsPDF & {lastAutoTable?:{finalY:number}}).lastAutoTable?.finalY??sectionY+20)+20;
  };
  const categoryTotals=new Map<string,bigint>();
  for(const row of r.rows){const key=row.type+" | "+row.category;categoryTotals.set(key,(categoryTotals.get(key)??0n)+decimalMinor(row.amount));}
  section("CATEGORY BREAKDOWN",["TYPE","CATEGORY","TOTAL","CURRENCY"],[...categoryTotals.entries()].map(([key,total])=>[...key.split(" | "),minorDecimal(total),r.currency]));
  section("ACCOUNT BALANCES",["ACCOUNT","TYPE","CURRENCY","BALANCE","ACTIVE"],r.accounts.map(x=>[x.name,x.type,x.currency,x.balance,x.active?"Yes":"No"]));
  section("BUDGETS",["BUDGET","CATEGORY","CURRENCY","AMOUNT","START","END"],r.budgets.map(x=>[x.name,x.category,x.currency,x.amount,x.start,x.end]));
  section("SAVINGS GOALS",["GOAL","CURRENCY","TARGET","SAVED","TARGET DATE","STATUS"],r.goals.map(x=>[x.name,x.currency,x.target,x.saved,x.targetDate,x.status]));
  return new Uint8Array(doc.output("arraybuffer"));
}
