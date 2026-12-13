import { Capacitor } from "@capacitor/core";
import { CapacitorSqliteDatabase, applyAsyncMigrations } from "../src/storage/capacitor.js";
import { AndroidKeystoreSecretProvider } from "../src/security/android-keystore.js";
import { FinanceService, type FinanceAccount, type FinanceEntity, type FinanceAccountType, type FinanceTransaction } from "../src/finance/finance-service.js";
import migration001 from "../migrations/001_finance_and_outbox.sql?raw";
import migration002 from "../migrations/002_outbox_leases.sql?raw";
import migration003 from "../migrations/003_finance_command_receipts.sql?raw";
import migration004 from "../migrations/004_account_lifecycle.sql?raw";

type EntryType = "income" | "expense" | "transfer";
const $ = <T extends HTMLElement>(id:string) => document.getElementById(id) as T;
const state:{page:string;entity:FinanceEntity;filter:string;accounts:readonly FinanceAccount[];entries:readonly FinanceTransaction[];service:FinanceService|null;ready:boolean}={
  page:"dashboard",entity:"personal",filter:"all",accounts:[],entries:[],service:null,ready:false
};
let pendingTransactionKey:string|null=null;
type ThemeMode="system"|"light"|"dark";
function applyTheme(mode:ThemeMode){
  const root=document.documentElement;
  root.dataset.theme=mode==="system"?(window.matchMedia("(prefers-color-scheme: light)").matches?"light":"dark"):mode;
  const selector=$<HTMLSelectElement>("themeMode");
  if(selector)selector.value=mode;
  const button=$<HTMLButtonElement>("themeToggle");
  if(button)button.setAttribute("aria-label",root.dataset.theme==="dark"?"Switch to light theme":"Switch to dark theme");
}
let themeMode:ThemeMode=(localStorage.getItem("myfin.theme") as ThemeMode)||"system";
if(!["system","light","dark"].includes(themeMode))themeMode="system";

const labels:Record<string,string>={dashboard:"ዋና",transactions:"ግብይቶች",accounts:"ሂሳቦች",budgets:"በጀት",reports:"ሪፖርቶች",settings:"ቅንብሮች"};
function toast(message:string){const node=$<HTMLDivElement>("toast");node.textContent=message;node.classList.add("show");window.setTimeout(()=>node.classList.remove("show"),2600);}
function navigate(page:string){if(!labels[page])return;state.page=page;document.querySelectorAll(".page").forEach(x=>x.classList.toggle("active",x.id===page));document.querySelectorAll<HTMLElement>("[data-go]").forEach(x=>x.classList.toggle("active",x.dataset.go===page));}
function money(minor:string|number){const value=BigInt(minor);const negative=value<0n;const absolute=negative?-value:value;const whole=absolute/100n;const fraction=(absolute%100n).toString().padStart(2,"0");return (negative?"−":"")+new Intl.NumberFormat("am-ET").format(whole)+"."+fraction+" ብር";}
function icon(name:string){return '<svg class="icon" aria-hidden="true"><use href="/icons.svg#'+name+'"></use></svg>';}
function escapeHtml(value:string){return value.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]!));}
function signed(entry:FinanceTransaction){return (entry.type==="income"?"+":entry.type==="expense"?"−":"⇄")+money(entry.amountMinor);}
async function refresh(){
  if(!state.service||!state.ready)return;
  state.accounts=await state.service.listAccounts(state.entity);
  state.entries=await state.service.listTransactions(state.entity);
  render();
}
function renderChart(){
  const node=$<HTMLDivElement>("chartBars");
  if(!node)return;
  const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Addis_Ababa",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());
  const part=(type:string)=>parts.find(x=>x.type===type)?.value??"0";
  const year=Number(part("year")),month=Number(part("month")),day=Number(part("day"));
  const days:{key:string;label:string;income:bigint;expense:bigint}[]=[];
  for(let offset=6;offset>=0;offset--){
    const date=new Date(Date.UTC(year,month-1,day-offset,12));
    const key=date.getUTCFullYear()+"-"+String(date.getUTCMonth()+1).padStart(2,"0")+"-"+String(date.getUTCDate()).padStart(2,"0");
    const entries=state.entries.filter(x=>x.effectiveDate===key);
    days.push({key,label:new Intl.DateTimeFormat("am-ET",{weekday:"short",timeZone:"UTC"}).format(date),
      income:entries.filter(x=>x.type==="income").reduce((n,x)=>n+BigInt(x.amountMinor),0n),
      expense:entries.filter(x=>x.type==="expense").reduce((n,x)=>n+BigInt(x.amountMinor),0n)});
  }
  const maximum=days.reduce((n,x)=>x.income>x.expense?(x.income>n?x.income:n):(x.expense>n?x.expense:n),0n)||1n;
  node.innerHTML=days.map(x=>{
    const incomeHeight=Math.max(4,Number(x.income*100n/maximum));
    const expenseHeight=Math.max(4,Number(x.expense*100n/maximum));
    return '<div class="chart-column" aria-label="'+escapeHtml(x.key)+'"><span class="bar income-bar" style="height:'+incomeHeight+'%" title="Income '+money(x.income.toString())+'"></span><span class="bar expense-bar" style="height:'+expenseHeight+'%" title="Expense '+money(x.expense.toString())+'"></span><small>'+escapeHtml(x.label)+'</small></div>';
  }).join("");
}
function render(){
  const income=state.entries.filter(x=>x.type==="income").reduce((n,x)=>n+BigInt(x.amountMinor),0n);
  const expense=state.entries.filter(x=>x.type==="expense").reduce((n,x)=>n+BigInt(x.amountMinor),0n);
  $("balance").textContent=money((income-expense).toString());
  renderChart();
  const stats=document.querySelectorAll(".stats strong");
  if(stats[0])stats[0].textContent="+ "+money(income.toString());
  if(stats[1])stats[1].textContent="− "+money(expense.toString());
  const row=(e:FinanceTransaction)=>'<div class="tx"><div class="txicon">'+icon(e.type==="income"?"arrow-down-left":e.type==="expense"?"arrow-up-right":"arrow-left-right")+'</div><div class="txmain"><b>'+escapeHtml(e.category)+'</b><small>'+escapeHtml(e.note||"ያለ ማስታወሻ")+' · '+escapeHtml(e.effectiveDate)+'</small></div><div class="txamount '+(e.type==="income"?"green":e.type==="expense"?"red":"muted")+'">'+signed(e)+'</div></div>';
  const sorted=[...state.entries];
  $("recent").innerHTML=sorted.length?sorted.slice(0,4).map(row).join(""):'<div class="empty">ገና ምንም የተመዘገበ ግብይት የለም።</div>';
  const filtered=state.filter==="all"?sorted:sorted.filter(x=>x.type===state.filter);
  $("allTransactions").innerHTML=filtered.length?filtered.map(row).join(""):'<div class="empty">በዚህ ምድብ ግብይት የለም።</div>';
  $("accountList").innerHTML=state.accounts.map(a=>'<div class="tx"><div class="txicon">'+icon("wallet")+'</div><div class="txmain"><b>'+escapeHtml(a.name)+'</b><small>'+escapeHtml(a.code)+' · '+escapeHtml(a.accountType.toUpperCase())+' · '+escapeHtml(a.currency)+'</small></div><button type="button" class="secondary" data-deactivate-account="'+escapeHtml(a.id)+'">ዝጋ</button></div>').join("")||'<div class="empty">ሂሳብ የለም።</div>';
  const assetAccounts=state.accounts.filter(a=>a.accountType==="asset");
  $("entryAccount").innerHTML=assetAccounts.map(a=>'<option value="'+escapeHtml(a.id)+'">'+escapeHtml(a.name)+' · '+escapeHtml(a.currency)+'</option>').join("");
  $("entryTargetAccount").innerHTML=assetAccounts.map(a=>'<option value="'+escapeHtml(a.id)+'">'+escapeHtml(a.name)+' · '+escapeHtml(a.currency)+'</option>').join("");
  $("entryTargetAccount").disabled=assetAccounts.length<2;
  $("dataStatus").textContent="SQLCipher የተመሰጠረ ማከማቻ · ንቁ";
  $("dataStatus").classList.add("green");
  $("today").textContent=new Intl.DateTimeFormat("am-ET",{dateStyle:"full"}).format(new Date())+" · "+(state.entity==="personal"?"የግል የሥራ ቦታ":"የንግድ የሥራ ቦታ");
}
function openEntry(type:EntryType){if(!state.ready){toast("የተመሰጠረ ማከማቻ እስኪከፈት ይጠብቁ።");return;} $("entryType").value=type;$("transferAccountField").hidden=type!=="transfer";$("entryModal").classList.add("open");$("entryAmount").focus();}
function close(id:string){$(id).classList.remove("open");}
async function boot(){
  try{
    if(!Capacitor.isNativePlatform()||Capacitor.getPlatform()!=="android")throw new Error("የMYFIN የተመሰጠረ ማከማቻ በAndroid Keystore ላይ ብቻ ይከፈታል።");
    const db=await CapacitorSqliteDatabase.open({database:"myfin_finance",encrypted:true,encryptionSecretProvider:new AndroidKeystoreSecretProvider(),version:1});
    await applyAsyncMigrations(db,[{id:"001_finance_and_outbox.sql",sql:migration001},{id:"002_outbox_leases.sql",sql:migration002},{id:"003_finance_command_receipts.sql",sql:migration003},{id:"004_account_lifecycle.sql",sql:migration004}]);
    state.service=new FinanceService(db);
    await state.service.initialize();
    const recovery=await state.service.recoverPendingTransactions();
    state.ready=true;
    await refresh();
    const logo=document.querySelector<HTMLImageElement>(".brand-mark");
    const themeControl=$<HTMLSelectElement>("themeMode");
    const iconUses=document.querySelectorAll('svg use[href^="/icons.svg#"]');
    const designTokens=getComputedStyle(document.documentElement);
    const stylesheetLoaded=document.styleSheets.length>0&&designTokens.getPropertyValue("--bg").trim()!=="";
    if(!stylesheetLoaded||!logo||!themeControl||iconUses.length<15)throw new Error("Visual identity assets or theme controls are incomplete.");
    await new Promise<void>((resolve,reject)=>{if(logo.complete&&logo.naturalWidth>0){resolve();return;}logo.addEventListener("load",()=>resolve(),{once:true});logo.addEventListener("error",()=>reject(new Error("MYFIN logo asset failed to load.")),{once:true});});
    console.log("MYFIN_VISUAL_ACCEPTANCE:PASS",JSON.stringify({logoLoaded:true,iconReferences:iconUses.length,themeMode,stylesheetLoaded,backgroundToken:designTokens.getPropertyValue("--bg").trim()}));
    if(import.meta.env.VITE_MYFIN_ACCEPTANCE==="1") await runFullAppAcceptance();
    toast(recovery.failed>0?"የተወሰኑ ግብይቶች እንደገና ሊሞከሩ ይጠብቃሉ።":"የተመሰጠረ የፋይናንስ ማከማቻ ተከፍቷል።");
  }catch(error){
    state.ready=false;
    const message=error instanceof Error?error.message:"የውሂብ ማከማቻ ስህተት።";
    if(import.meta.env.VITE_MYFIN_ACCEPTANCE==="1")console.error("MYFIN_FULL_APP_ACCEPTANCE:FAIL",error);
    $("dataStatus").textContent="የተመሰጠረ ማከማቻ አልተከፈተም";
    $("dataStatus").classList.remove("green");
    $("recent").innerHTML='<div class="empty">'+escapeHtml(message)+'<br>ውሂብ ያለ ምስጠራ አይቀመጥም።</div>';
    $("allTransactions").innerHTML='<div class="empty">የደህንነት ግንኙነት አልተሳካም።</div>';
    $("accountList").innerHTML='<div class="empty">የተመሰጠረ የSQLite ግንኙነት ሳይኖር ሂሳቦች አይታዩም።</div>';
    toast("የደህንነት ማስጠንቀቂያ፦ ማከማቻው አልተከፈተም።");
  }
}
applyTheme(themeMode);
window.matchMedia("(prefers-color-scheme: light)").addEventListener("change",()=>{if(themeMode==="system")applyTheme("system");});
$("themeMode").addEventListener("change",()=>{themeMode=$<HTMLSelectElement>("themeMode").value as ThemeMode;localStorage.setItem("myfin.theme",themeMode);applyTheme(themeMode);});
$("themeToggle").addEventListener("click",()=>{themeMode=document.documentElement.dataset.theme==="dark"?"light":"dark";localStorage.setItem("myfin.theme",themeMode);applyTheme(themeMode);});
document.querySelectorAll<HTMLElement>("[data-go]").forEach(b=>b.addEventListener("click",()=>navigate(b.dataset.go!)));
document.querySelectorAll<HTMLElement>("[data-add]").forEach(b=>b.addEventListener("click",()=>{const type=b.dataset.add;if(type==="income"||type==="expense"||type==="transfer")openEntry(type);}));
$("entryType").addEventListener("change",()=>{$("transferAccountField").hidden=$<HTMLSelectElement>("entryType").value!=="transfer";});
$("accountList").addEventListener("click",async event=>{const target=event.target;if(!(target instanceof Element))return;const button=target.closest<HTMLButtonElement>("[data-deactivate-account]");if(!button||!state.service)return;button.disabled=true;try{const changed=await state.service.deactivateAccount(state.entity,button.dataset.deactivateAccount!);if(!changed)throw new Error("Account is already inactive or outside this workspace.");await refresh();toast("ሂሳቡ ተዘግቷል።");}catch(error){toast(error instanceof Error?error.message:"ሂሳቡን መዝጋት አልተቻለም።");}finally{button.disabled=false;}});
$("closeModal").addEventListener("click",()=>close("entryModal"));
$("entryModal").addEventListener("click",e=>{if(e.target===$("entryModal"))close("entryModal");});
$("entryForm").addEventListener("input",()=>{pendingTransactionKey=null;});
$("entryForm").addEventListener("submit",async e=>{
  e.preventDefault();if(!state.service||!state.ready)return;
  const button=$<HTMLButtonElement>("saveEntry");button.disabled=true;
  try{
    const type=$<HTMLSelectElement>("entryType").value as EntryType;
    const amount=$<HTMLInputElement>("entryAmount").value;
    const accountId=$<HTMLSelectElement>("entryAccount").value;
    if(!accountId)throw new Error("ንቁ የንብረት ሂሳብ ይፍጠሩ።");
    if(!pendingTransactionKey)pendingTransactionKey=globalThis.crypto.randomUUID();
    await state.service.recordTransaction({entityId:state.entity,type,amount,accountId,...(type==="transfer"?{targetAccountId:$<HTMLSelectElement>("entryTargetAccount").value}:{}),category:$<HTMLSelectElement>("entryCategory").value,note:$<HTMLInputElement>("entryNote").value,idempotencyKey:pendingTransactionKey});
    await refresh();close("entryModal");$("entryForm").reset();pendingTransactionKey=null;toast("ግብይቱ በተመሰጠረ ዳታቤዝ ተመዝግቧል።");
  }catch(error){toast(error instanceof Error?error.message:"ግብይቱን መመዝገብ አልተቻለም።");}
  finally{button.disabled=false;}
});
document.querySelectorAll<HTMLElement>("[data-filter]").forEach(b=>b.addEventListener("click",()=>{state.filter=b.dataset.filter!;document.querySelectorAll("[data-filter]").forEach(x=>x.classList.toggle("selected",x===b));render();}));
function openEntity(){$("entityModal").classList.add("open");}
$("entityBtn").addEventListener("click",openEntity);$("settingsEntity").addEventListener("click",openEntity);$("closeEntity").addEventListener("click",()=>close("entityModal"));
let pendingEntity:FinanceEntity="personal";
document.querySelectorAll<HTMLElement>("[data-entity]").forEach(b=>b.addEventListener("click",()=>{pendingEntity=b.dataset.entity as FinanceEntity;document.querySelectorAll("[data-entity]").forEach(x=>x.classList.toggle("selected",x===b));}));
$("confirmEntity").addEventListener("click",async()=>{state.entity=pendingEntity;$("entityBtn").innerHTML=icon(state.entity==="personal"?"user-round":"building-2")+"<span>"+(state.entity==="personal"?"ግል":"ንግድ")+"</span>"+icon("chevron-down");$("settingsEntity").textContent=state.entity==="personal"?"ግል":"ንግድ";close("entityModal");await refresh();});
$("closeAccountModal").addEventListener("click",()=>close("accountModal"));
$("addAccount").addEventListener("click",()=>{if(state.ready)$("accountModal").classList.add("open");else toast("የተመሰጠረ ማከማቻ አልተከፈተም።");});
$("accountForm").addEventListener("submit",async e=>{
  e.preventDefault();if(!state.service||!state.ready)return;
  const button=$<HTMLButtonElement>("saveAccount");button.disabled=true;
  try{
    await state.service.createAccount({entityId:state.entity,name:$<HTMLInputElement>("accountName").value,accountType:$<HTMLSelectElement>("accountType").value as FinanceAccountType,currency:$<HTMLSelectElement>("accountCurrency").value});
    await refresh();$("accountForm").reset();close("accountModal");toast("ሂሳቡ በተመሰጠረ ማከማቻ ተፈጥሯል።");
  }catch(error){toast(error instanceof Error?error.message:"ሂሳብ መፍጠር አልተቻለም።");}
  finally{button.disabled=false;}
});
$("language").addEventListener("change",e=>{const v=(e.target as HTMLSelectElement).value;toast(v==="en"?"English translation is being added in the localization increment.":"ቋንቋ፡ አማርኛ");});
async function runFullAppAcceptance():Promise<void>{
  if(!state.service)throw new Error("Acceptance gate requires the live full-app FinanceService.");
  const service=state.service;
  const categories=["CI Acceptance Income","CI Acceptance Expense","CI Acceptance Transfer"] as const;
  const priorEntries=await service.listTransactions("personal");
  const priorCounts=categories.map(category=>priorEntries.filter(entry=>entry.category===category).length);
  const hasPriorAcceptance=priorCounts.some(count=>count>0);
  const isProcessRestart=priorCounts.every(count=>count===1);
  if(hasPriorAcceptance&&!isProcessRestart)throw new Error("Persisted acceptance data is incomplete or duplicated: "+priorCounts.join(","));
  const personalAccounts=await service.listAccounts("personal");
  const businessAccounts=await service.listAccounts("business");
  const personalCash=personalAccounts.find(account=>account.accountType==="asset");
  const businessCash=businessAccounts.find(account=>account.accountType==="asset");
  if(!personalCash||!businessCash)throw new Error("Acceptance gate could not find both workspace cash accounts.");
  const savings=personalAccounts.find(account=>account.name==="CI Acceptance Savings");
  if(isProcessRestart){
    if(!savings)throw new Error("Process restart lost the persisted personal savings account.");
    if(businessAccounts.some(account=>account.id===savings.id))throw new Error("Cross-workspace account isolation failed after process restart.");
    if(personalAccounts.some(account=>account.name==="CI Acceptance Deactivation"))throw new Error("Deactivated account became active after process restart.");
    for(const category of categories){
      if(priorEntries.filter(entry=>entry.category===category).length!==1)throw new Error("Persisted transaction missing or duplicated after process restart: "+category);
    }
    console.log("MYFIN_FULL_APP_ACCEPTANCE:PROCESS_RESTART_PASS",JSON.stringify({verifiedTransactions:3,personalAccounts:personalAccounts.length,businessAccounts:businessAccounts.length,encryptedDatabaseReopened:true}));
    return;
  }
  if(businessAccounts.some(account=>account.id===savings?.id))throw new Error("Cross-workspace account isolation failed.");
  const disposable=await service.createAccount({entityId:"personal",name:"CI Acceptance Deactivation",accountType:"asset",currency:"ETB"});
  if(!(await service.deactivateAccount("personal",disposable.id)))throw new Error("Account deactivation did not update one row.");
  if(await service.deactivateAccount("personal",disposable.id))throw new Error("Account deactivation was not idempotent.");
  if((await service.listAccounts("personal")).some(account=>account.id===disposable.id))throw new Error("Inactive account remained in the active account list.");
  const common={entityId:"personal" as const,amount:"12.34",currency:"ETB",accountId:personalCash.id,category:"CI Acceptance Income",note:"Synthetic full-app acceptance",effectiveDate:"2026-12-13"};
  await service.recordTransaction({...common,type:"income",idempotencyKey:"ci-full-app-income-001"});
  await service.recordTransaction({...common,type:"expense",category:"CI Acceptance Expense",idempotencyKey:"ci-full-app-expense-001"});
  await service.recordTransaction({...common,type:"transfer",category:"CI Acceptance Transfer",targetAccountId:(savings??await service.createAccount({entityId:"personal",name:"CI Acceptance Savings",accountType:"asset",currency:"ETB"})).id,idempotencyKey:"ci-full-app-transfer-001"});
  const entries=await service.listTransactions("personal");
  for(const category of categories){
    if(entries.filter(entry=>entry.category===category).length!==1)throw new Error("Acceptance transaction was missing or duplicated: "+category);
  }
  console.log("MYFIN_FULL_APP_ACCEPTANCE:FIRST_INSTALL_PASS",JSON.stringify({entries:entries.length,personalAccounts:(await service.listAccounts("personal")).length,businessAccounts:(await service.listAccounts("business")).length}));
}
boot();
