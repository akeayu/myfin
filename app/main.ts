import { Capacitor } from "@capacitor/core";
import { HttpMyfinApiClient } from "../src/platform/http-client.js";
import { AndroidSecureSessionVault } from "../src/security/android-session-vault.js";
import type { PublicProfile } from "../src/platform/backend-contracts.js";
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
const labels:Record<string,string>={dashboard:"ዋና",transactions:"ግብይቶች",accounts:"ሂሳቦች",budgets:"በጀት",reports:"ሪፖርቶች",settings:"ቅንብሮች",profile:"Profile",subscriptions:"Subscriptions",about:"About"};
function toast(message:string){const node=$<HTMLDivElement>("toast");node.textContent=message;node.classList.add("show");window.setTimeout(()=>node.classList.remove("show"),2600);}
function navigate(page:string){if(!labels[page])return;state.page=page;document.querySelectorAll(".page").forEach(x=>x.classList.toggle("active",x.id===page));document.querySelectorAll<HTMLElement>("[data-go]").forEach(x=>x.classList.toggle("active",x.dataset.go===page));}
function money(minor:string|number){const value=BigInt(minor);const negative=value<0n;const absolute=negative?-value:value;const whole=absolute/100n;const fraction=(absolute%100n).toString().padStart(2,"0");return (negative?"−":"")+new Intl.NumberFormat("am-ET").format(whole)+"."+fraction+" ብር";}
function escapeHtml(value:string){return value.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]!));}
function signed(entry:FinanceTransaction){return (entry.type==="income"?"+":entry.type==="expense"?"−":"⇄")+money(entry.amountMinor);}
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
  const row=(e:FinanceTransaction)=>'<div class="tx"><div class="txicon">'+(e.type==="income"?"↙":e.type==="expense"?"↗":"⇄")+'</div><div class="txmain"><b>'+escapeHtml(e.category)+'</b><small>'+escapeHtml(e.note||"ያለ ማስታወሻ")+' · '+escapeHtml(e.effectiveDate)+'</small></div><div class="txamount '+(e.type==="income"?"green":e.type==="expense"?"red":"muted")+'">'+signed(e)+'</div></div>';
  const sorted=[...state.entries];
  $("recent").innerHTML=sorted.length?sorted.slice(0,4).map(row).join(""):'<div class="empty">ገና ምንም የተመዘገበ ግብይት የለም።</div>';
  const filtered=state.filter==="all"?sorted:sorted.filter(x=>x.type===state.filter);
  $("allTransactions").innerHTML=filtered.length?filtered.map(row).join(""):'<div class="empty">በዚህ ምድብ ግብይት የለም።</div>';
  $("accountList").innerHTML=state.accounts.map(a=>'<div class="tx"><div class="txicon">▤</div><div class="txmain"><b>'+escapeHtml(a.name)+'</b><small>'+escapeHtml(a.code)+' · '+escapeHtml(a.accountType.toUpperCase())+' · '+escapeHtml(a.currency)+'</small></div><button type="button" class="secondary" data-deactivate-account="'+escapeHtml(a.id)+'">ዝጋ</button></div>').join("")||'<div class="empty">ሂሳብ የለም።</div>';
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

let apiClient: HttpMyfinApiClient | null = null;
const sessionVault = new AndroidSecureSessionVault();
let currentProfile: PublicProfile | null = null;
let applicationBooted = false;
function authError(message: string) {
  const node = $("authError");
  node.textContent = message;
  node.hidden = false;
}
function clearAuthError() { $("authError").hidden = true; $("authError").textContent = ""; }
function authView(view: "login" | "register" | "recovery" | "verify" | "recoveryComplete") {
  clearAuthError();
  const forms: Record<string,string> = { login:"loginForm", register:"registerForm", recovery:"recoveryStartForm", verify:"verifyEmailForm", recoveryComplete:"recoveryCompleteForm" };
  for (const id of Object.values(forms)) $(id).hidden = true;
  $(forms[view]!).hidden = false;
  document.querySelectorAll<HTMLElement>("[data-auth-view]").forEach(x => x.classList.toggle("selected", x.dataset.authView === view));
  $("authTitle").textContent = view === "register" ? "Create your MYFIN account" : view === "recovery" || view === "recoveryComplete" ? "Recover your account" : view === "verify" ? "Verify your email" : "Sign in to MYFIN";
  $("authIntro").textContent = view === "verify" ? "Enter the one-time code sent to your verified email address." : view.startsWith("recovery") ? "Complete the secure account recovery process." : "Use your verified MYFIN account to access your financial workspace.";
}
function profileToForm(profile: PublicProfile) {
  currentProfile = profile;
  $("profileName").value = profile.displayName;
  $("profileEmail").value = profile.email;
  $("profilePhone").value = profile.phoneE164 ?? "";
  $("profileLocale").value = profile.locale;
}
async function openApplication(profile: PublicProfile) {
  currentProfile = profile;
  profileToForm(profile);
  $("authGate").hidden = true;
  $("application").hidden = false;
  if (!applicationBooted) {
    applicationBooted = true;
    await boot();
  }
}
function apiMessage<T>(result: { ok: true; data: T } | { ok: false; error: { message: string } }): T {
  if (!result.ok) throw new Error(result.error.message);
  return result.data;
}
async function startAuthentication() {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== "android") {
    authError("MYFIN authentication and encrypted storage require the native Android application.");
    return;
  }
  const configured = (import.meta.env.VITE_MYFIN_API_BASE_URL as string | undefined)?.trim();
  if (!configured) {
    authError("MYFIN secure API endpoint is not configured in this build. Sign-in and registration are disabled until the production API is configured.");
    authView("login");
    return;
  }
  try {
    apiClient = new HttpMyfinApiClient(configured, sessionVault);
    const saved = await sessionVault.read();
    if (!saved) { authView("login"); return; }
    let profile = await apiClient.getProfile();
    if (!profile.ok) {
      const refreshed = await apiClient.refresh(saved.refreshToken);
      if (!refreshed.ok) throw new Error("Your session expired. Please sign in again.");
      profile = await apiClient.getProfile();
    }
    await openApplication(apiMessage(profile));
  } catch (error) {
    authError(error instanceof Error ? error.message : "Unable to verify the saved MYFIN session.");
    authView("login");
  }
}
document.querySelectorAll<HTMLElement>("[data-auth-view]").forEach(button => button.addEventListener("click", () => authView(button.dataset.authView as "login" | "register" | "recovery")));
$("registerKind").addEventListener("change", () => {
  const organization = $("registerKind").value === "organization";
  $("registerOrganizationFields").hidden = !organization;
  $("registerLegalName").required = organization;
  $("registerDisplayName").required = organization;
});
$("loginForm").addEventListener("submit", async event => {
  event.preventDefault(); clearAuthError();
  if (!apiClient) { authError("MYFIN secure API is not configured."); return; }
  const button = $<HTMLButtonElement>("loginSubmit"); button.disabled = true;
  try {
    const result = await apiClient.login({ email: $<HTMLInputElement>("loginEmail").value.trim(), password: $<HTMLInputElement>("loginPassword").value, deviceId: globalThis.crypto.randomUUID() });
    await openApplication(apiMessage(result).profile);
  } catch (error) { authError(error instanceof Error ? error.message : "Sign-in failed."); }
  finally { button.disabled = false; }
});
$("registerForm").addEventListener("submit", async event => {
  event.preventDefault(); clearAuthError();
  if (!apiClient) { authError("MYFIN secure API is not configured."); return; }
  const button = $<HTMLButtonElement>("registerSubmit"); button.disabled = true;
  try {
    const kind = $<HTMLSelectElement>("registerKind").value as "personal" | "organization";
    const input = {
      email: $<HTMLInputElement>("registerEmail").value.trim(),
      password: $<HTMLInputElement>("registerPassword").value,
      displayName: $<HTMLInputElement>("registerName").value.trim(),
      accountKind: kind,
      locale: $<HTMLSelectElement>("registerLocale").value as "am-ET" | "en-ET",
      idempotencyKey: globalThis.crypto.randomUUID(),
      ...(kind === "organization" ? { organization: { legalName: $<HTMLInputElement>("registerLegalName").value.trim(), displayName: $<HTMLInputElement>("registerDisplayName").value.trim(), registrationNumber: $<HTMLInputElement>("registerRegistrationNumber").value.trim() || null } } : {})
    };
    const challenge = apiMessage(await apiClient.register(input));
    $("verifyChallenge").value = challenge.challengeId;
    $("authIntro").textContent = "A verification code was requested for " + challenge.maskedDestination + ". It expires at " + challenge.expiresAt + ".";
    authView("verify");
    $("verifyChallenge").value = challenge.challengeId;
  } catch (error) { authError(error instanceof Error ? error.message : "Registration failed."); }
  finally { button.disabled = false; }
});
$("verifyEmailForm").addEventListener("submit", async event => {
  event.preventDefault(); clearAuthError();
  if (!apiClient) return;
  try {
    const result = await apiClient.verifyEmail({ challengeId: $<HTMLInputElement>("verifyChallenge").value, oneTimeCode: $<HTMLInputElement>("verifyCode").value.trim() });
    await openApplication(apiMessage(result).profile);
  } catch (error) { authError(error instanceof Error ? error.message : "Email verification failed."); }
});
$("recoveryStartForm").addEventListener("submit", async event => {
  event.preventDefault(); clearAuthError();
  if (!apiClient) return;
  try {
    const result = apiMessage(await apiClient.startRecovery({ email: $<HTMLInputElement>("recoveryEmail").value.trim(), delivery: "email" }));
    $("recoveryChallenge").value = result.challengeId;
    authView("recoveryComplete");
    $("recoveryChallenge").value = result.challengeId;
    $("authIntro").textContent = "If the account can be verified, a time-limited recovery code will be delivered to its registered email.";
  } catch (error) { authError(error instanceof Error ? error.message : "Recovery request could not be completed."); }
});
$("recoveryCompleteForm").addEventListener("submit", async event => {
  event.preventDefault(); clearAuthError();
  if (!apiClient) return;
  try {
    apiMessage(await apiClient.completeRecovery({ challengeId: $<HTMLInputElement>("recoveryChallenge").value, oneTimeCode: $<HTMLInputElement>("recoveryCode").value.trim(), newPassword: $<HTMLInputElement>("recoveryNewPassword").value }));
    authView("login");
    authError("Password reset completed. Sign in with your new password. Your encrypted local database key is not changed by account password recovery.");
  } catch (error) { authError(error instanceof Error ? error.message : "Account recovery failed."); }
});
$("saveProfile").addEventListener("click", async () => {
  if (!apiClient) return;
  try {
    const profile = apiMessage(await apiClient.updateProfile({ displayName: $<HTMLInputElement>("profileName").value.trim(), phoneE164: $<HTMLInputElement>("profilePhone").value.trim() || null, locale: $<HTMLSelectElement>("profileLocale").value as "am-ET" | "en-ET" }));
    profileToForm(profile); toast("Profile saved.");
  } catch (error) { toast(error instanceof Error ? error.message : "Profile update failed."); }
});
$("loadOrganization").addEventListener("click", async () => {
  if (!apiClient) return;
  const id = $<HTMLInputElement>("organizationId").value.trim();
  if (!id) { toast("Enter an organization ID."); return; }
  try {
    const organization = apiMessage(await apiClient.getOrganization(id));
    const members = apiMessage(await apiClient.listOrganizationMembers(id));
    $("organizationDetails").innerHTML = "<h3>" + escapeHtml(organization.displayName) + "</h3><p>" + escapeHtml(organization.legalName) + " · " + escapeHtml(organization.countryCode) + " · " + escapeHtml(organization.baseCurrency) + "</p>";
    $("organizationMembers").innerHTML = "<h3>Members</h3>" + (members.map(member => "<div class='settingsrow'><span>" + escapeHtml(member.displayName) + " · " + escapeHtml(member.email) + "</span><b>" + escapeHtml(member.role) + " · " + escapeHtml(member.status) + "</b></div>").join("") || "<p class='muted'>No members are listed.</p>");
  } catch (error) { toast(error instanceof Error ? error.message : "Organization access failed."); }
});
async function loadSubscriptions() {
  if (!apiClient) return;
  try {
    const current = apiMessage(await apiClient.getSubscription());
    $("currentSubscription").innerHTML = "<b>Current subscription: " + escapeHtml(current.mode.replaceAll("_", " ").toUpperCase()) + "</b><p>Status: " + escapeHtml(current.status) + "</p><p>Renewal: " + escapeHtml(current.renewsAt ?? "Not scheduled") + "</p><ul>" + current.entitlements.map(item => "<li>" + escapeHtml(item.key) + ": " + (item.enabled ? "Enabled" : "Disabled") + " · " + item.used + "/" + (item.limit ?? "Unlimited") + "</li>").join("") + "</ul>";
    const plans = apiMessage(await apiClient.listSubscriptionPlans());
    $("subscriptionPlans").innerHTML = plans.map(plan => "<article class='plan-card'><h3>" + escapeHtml(plan.name) + "</h3><p>" + escapeHtml(plan.audience) + " · " + (plan.price ? escapeHtml(plan.price.amountMinor + " " + plan.price.currency + " / " + plan.price.interval) : "Price not configured") + "</p><ul>" + plan.features.map(feature => "<li>" + escapeHtml(feature) + "</li>").join("") + "</ul></article>").join("");
  } catch (error) { $("subscriptionPlans").textContent = error instanceof Error ? error.message : "Unable to load subscription details."; }
}
document.querySelectorAll<HTMLElement>("[data-go='subscriptions']").forEach(button => button.addEventListener("click", () => { void loadSubscriptions(); }));
$("logoutButton").addEventListener("click", async () => {
  try {
    const saved = await sessionVault.read();
    if (apiClient && saved) await apiClient.logout(saved.sessionId);
    else await sessionVault.clear();
  } catch (error) { toast(error instanceof Error ? error.message : "Sign-out failed."); return; }
  $("application").hidden = true; $("authGate").hidden = false; applicationBooted = false; currentProfile = null; authView("login");
});

startAuthentication();
