import { Capacitor } from "@capacitor/core";
import { CapacitorSqliteDatabase, applyAsyncMigrations } from "../src/storage/capacitor.js";
import { AndroidKeystoreSecretProvider } from "../src/security/android-keystore.js";
import { FinanceService, type FinanceAccount, type FinanceEntity, type FinanceAccountType, type FinanceTransaction } from "../src/finance/finance-service.js";
import migration001 from "../migrations/001_finance_and_outbox.sql?raw";
import migration002 from "../migrations/002_outbox_leases.sql?raw";
import migration003 from "../migrations/003_finance_command_receipts.sql?raw";

type EntryType = "income" | "expense";
const $ = <T extends HTMLElement>(id:string) => document.getElementById(id) as T;
const state:{page:string;entity:FinanceEntity;filter:string;accounts:readonly FinanceAccount[];entries:readonly FinanceTransaction[];service:FinanceService|null;ready:boolean}={
  page:"dashboard",entity:"personal",filter:"all",accounts:[],entries:[],service:null,ready:false
};
let pendingTransactionKey:string|null=null;
const labels:Record<string,string>={dashboard:"ዋና",transactions:"ግብይቶች",accounts:"ሂሳቦች",budgets:"በጀት",reports:"ሪፖርቶች",settings:"ቅንብሮች"};
function toast(message:string){const node=$<HTMLDivElement>("toast");node.textContent=message;node.classList.add("show");window.setTimeout(()=>node.classList.remove("show"),2600);}
function navigate(page:string){if(!labels[page])return;state.page=page;document.querySelectorAll(".page").forEach(x=>x.classList.toggle("active",x.id===page));document.querySelectorAll<HTMLElement>("[data-go]").forEach(x=>x.classList.toggle("active",x.dataset.go===page));}
function money(minor:string|number){const value=BigInt(minor);const negative=value<0n;const absolute=negative?-value:value;const whole=absolute/100n;const fraction=(absolute%100n).toString().padStart(2,"0");return (negative?"−":"")+new Intl.NumberFormat("am-ET").format(whole)+"."+fraction+" ብር";}
function escapeHtml(value:string){return value.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]!));}
function signed(entry:FinanceTransaction){return (entry.type==="income"?"+":"−")+money(entry.amountMinor);}
async function refresh(){
  if(!state.service||!state.ready)return;
  state.accounts=await state.service.listAccounts(state.entity);
  state.entries=await state.service.listTransactions(state.entity);
  render();
}
function render(){
  const income=state.entries.filter(x=>x.type==="income").reduce((n,x)=>n+BigInt(x.amountMinor),0n);
  const expense=state.entries.filter(x=>x.type==="expense").reduce((n,x)=>n+BigInt(x.amountMinor),0n);
  $("balance").textContent=money((income-expense).toString());
  const stats=document.querySelectorAll(".stats strong");
  if(stats[0])stats[0].textContent="+ "+money(income.toString());
  if(stats[1])stats[1].textContent="− "+money(expense.toString());
  const row=(e:FinanceTransaction)=>'<div class="tx"><div class="txicon">'+(e.type==="income"?"↙":"↗")+'</div><div class="txmain"><b>'+escapeHtml(e.category)+'</b><small>'+escapeHtml(e.note||"ያለ ማስታወሻ")+' · '+escapeHtml(e.effectiveDate)+'</small></div><div class="txamount '+(e.type==="income"?"green":"red")+'">'+signed(e)+'</div></div>';
  const sorted=[...state.entries];
  $("recent").innerHTML=sorted.length?sorted.slice(0,4).map(row).join(""):'<div class="empty">ገና ምንም የተመዘገበ ግብይት የለም።</div>';
  const filtered=state.filter==="all"?sorted:sorted.filter(x=>x.type===state.filter);
  $("allTransactions").innerHTML=filtered.length?filtered.map(row).join(""):'<div class="empty">በዚህ ምድብ ግብይት የለም።</div>';
  $("accountList").innerHTML=state.accounts.map(a=>'<div class="tx"><div class="txicon">▤</div><div class="txmain"><b>'+escapeHtml(a.name)+'</b><small>'+escapeHtml(a.code)+' · '+escapeHtml(a.accountType.toUpperCase())+' · '+escapeHtml(a.currency)+'</small></div><span class="muted">'+(a.isActive?"ንቁ":"ዝግ")+'</span></div>').join("")||'<div class="empty">ሂሳብ የለም።</div>';
  const assetAccounts=state.accounts.filter(a=>a.accountType==="asset");
  $("entryAccount").innerHTML=assetAccounts.map(a=>'<option value="'+escapeHtml(a.id)+'">'+escapeHtml(a.name)+' · '+escapeHtml(a.currency)+'</option>').join("");
  $("dataStatus").textContent="SQLCipher የተመሰጠረ ማከማቻ · ንቁ";
  $("dataStatus").classList.add("green");
  $("today").textContent=new Intl.DateTimeFormat("am-ET",{dateStyle:"full"}).format(new Date())+" · "+(state.entity==="personal"?"የግል የሥራ ቦታ":"የንግድ የሥራ ቦታ");
}
function openEntry(type:EntryType){if(!state.ready){toast("የተመሰጠረ ማከማቻ እስኪከፈት ይጠብቁ።");return;} $("entryType").value=type;$("entryModal").classList.add("open");$("entryAmount").focus();}
function close(id:string){$(id).classList.remove("open");}
async function boot(){
  try{
    if(!Capacitor.isNativePlatform()||Capacitor.getPlatform()!=="android")throw new Error("የMYFIN የተመሰጠረ ማከማቻ በAndroid Keystore ላይ ብቻ ይከፈታል።");
    const db=await CapacitorSqliteDatabase.open({database:"myfin_finance",encrypted:true,encryptionSecretProvider:new AndroidKeystoreSecretProvider(),version:1});
    await applyAsyncMigrations(db,[{id:"001_finance_and_outbox.sql",sql:migration001},{id:"002_outbox_leases.sql",sql:migration002},{id:"003_finance_command_receipts.sql",sql:migration003}]);
    state.service=new FinanceService(db);
    await state.service.initialize();
    const recovery=await state.service.recoverPendingTransactions();
    state.ready=true;
    await refresh();
    toast(recovery.failed>0?"የተወሰኑ ግብይቶች እንደገና ሊሞከሩ ይጠብቃሉ።":"የተመሰጠረ የፋይናንስ ማከማቻ ተከፍቷል።");
  }catch(error){
    state.ready=false;
    const message=error instanceof Error?error.message:"የውሂብ ማከማቻ ስህተት።";
    $("dataStatus").textContent="የተመሰጠረ ማከማቻ አልተከፈተም";
    $("dataStatus").classList.remove("green");
    $("recent").innerHTML='<div class="empty">'+escapeHtml(message)+'<br>ውሂብ ያለ ምስጠራ አይቀመጥም።</div>';
    $("allTransactions").innerHTML='<div class="empty">የደህንነት ግንኙነት አልተሳካም።</div>';
    $("accountList").innerHTML='<div class="empty">የተመሰጠረ የSQLite ግንኙነት ሳይኖር ሂሳቦች አይታዩም።</div>';
    toast("የደህንነት ማስጠንቀቂያ፦ ማከማቻው አልተከፈተም።");
  }
}
document.querySelectorAll<HTMLElement>("[data-go]").forEach(b=>b.addEventListener("click",()=>navigate(b.dataset.go!)));
document.querySelectorAll<HTMLElement>("[data-add]").forEach(b=>b.addEventListener("click",()=>{const type=b.dataset.add;if(type==="income"||type==="expense")openEntry(type);else toast("የሂሳብ ዝውውር በሚቀጥለው የልማት ደረጃ ይገናኛል።");}));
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
    await state.service.recordTransaction({entityId:state.entity,type,amount,accountId,category:$<HTMLSelectElement>("entryCategory").value,note:$<HTMLInputElement>("entryNote").value,idempotencyKey:pendingTransactionKey});
    await refresh();close("entryModal");$("entryForm").reset();pendingTransactionKey=null;toast("ግብይቱ በተመሰጠረ ዳታቤዝ ተመዝግቧል።");
  }catch(error){toast(error instanceof Error?error.message:"ግብይቱን መመዝገብ አልተቻለም።");}
  finally{button.disabled=false;}
});
document.querySelectorAll<HTMLElement>("[data-filter]").forEach(b=>b.addEventListener("click",()=>{state.filter=b.dataset.filter!;document.querySelectorAll("[data-filter]").forEach(x=>x.classList.toggle("selected",x===b));render();}));
function openEntity(){$("entityModal").classList.add("open");}
$("entityBtn").addEventListener("click",openEntity);$("settingsEntity").addEventListener("click",openEntity);$("closeEntity").addEventListener("click",()=>close("entityModal"));
let pendingEntity:FinanceEntity="personal";
document.querySelectorAll<HTMLElement>("[data-entity]").forEach(b=>b.addEventListener("click",()=>{pendingEntity=b.dataset.entity as FinanceEntity;document.querySelectorAll("[data-entity]").forEach(x=>x.classList.toggle("selected",x===b));}));
$("confirmEntity").addEventListener("click",async()=>{state.entity=pendingEntity;$("entityBtn").textContent=state.entity==="personal"?"👤 ግል ▾":"🏢 ንግድ ▾";$("settingsEntity").textContent=state.entity==="personal"?"ግል":"ንግድ";close("entityModal");await refresh();});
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
boot();
