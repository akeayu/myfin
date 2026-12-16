import { describe, expect, it } from "vitest";
import { readFile } from "node:fs/promises";

const readRepoFile = (path: string) => readFile(new URL("../" + path, import.meta.url), "utf8");

describe("MYFIN matrix onboarding and owner registration UI contract", () => {
  it("shows the first-install welcome/tutorial before owner registration", async () => {
    const html = await readRepoFile("app/index.html");
    const main = await readRepoFile("app/main.ts");
    expect(html).toContain('id="welcomeTutorial"');
    expect(html).toContain('id="onboardingContinue"');
    expect(html).toContain('id="onboardingLocale"');
    expect(main).toContain('myfin:onboarding:tutorial:v3');
    expect(main).toContain('$("welcomeTutorial").hidden=hasOwner||acceptanceMode||tutorialSeen');
  });

  it("renders the complete owner profile form and password visibility controls", async () => {
    const html = await readRepoFile("app/index.html");
    for (const id of ["ownerFirstName", "ownerFatherName", "ownerLastName", "ownerEmail", "ownerPhone", "ownerSex", "ownerBirthCalendar", "ownerBirthYear", "ownerBirthMonth", "ownerBirthDay", "ownerEnrollCredential", "ownerEnrollConfirm"]) {
      expect(html, id).toContain('id="' + id + '"');
    }
    expect(html).toContain('data-password-toggle="ownerEnrollCredential"');
    expect(html).toContain('data-password-toggle="ownerEnrollConfirm"');
    expect(html).toContain('data-password-toggle="ownerUnlockCredential"');
    expect(html).toContain("የይለፍ ቃል");
    expect(html).not.toContain("የአካባቢ ይለፍ ቃል");
  });

  it("locks the product to the black Matrix theme and hides the lock button from the interface", async () => {
    const html = await readRepoFile("app/index.html");
    const main = await readRepoFile("app/main.ts");
    expect(html).toContain('data-theme="matrix"');
    expect(html).toContain(".matrix-visual");
    expect(html).toContain("class=\"sidebar\"");
    expect(html).toContain("class=\"app-footer\"");
    expect(html).toContain("class=\"matrix-ambient\"");
    expect(html).toContain("class=\"neon-wordmark\"");
    expect(html).toContain("class=\"header-neon-tag\"");
    expect(html).toContain("class=\"welcome-kicker\"");
    expect(html).toContain(".matrix-cube");
    expect(html).toContain("#ownerLockButton{display:none!important}");
    expect(html).not.toContain('<option value="light">Light');
    expect(main).toContain('document.documentElement.dataset.theme="matrix"');
    expect(main).not.toContain('new Intl.DateTimeFormat("am-ET",{dateStyle:"full"})');
    expect(main).toContain("formatEthiopianDate(ethiopianToday");
  });
 
  it("shows a replayable multi-step first-run tutorial in both local-first and standard-auth packages", async () => {
    const html = await readRepoFile("app/index.html");
    const main = await readRepoFile("app/main.ts");
    const workflow = await readRepoFile(".github/workflows/android-app-shell.yml");
    expect(html).toContain('data-tutorial-step="0"');
    expect(html).toContain('id="onboardingBack"');
    expect(html).toContain('id="onboardingStepLabel"');
    expect(html).toContain('id="replayTutorial"');
    expect(main).toContain("function showFirstRunTutorial()");
    expect(main).toContain("if(showFirstRunTutorial())return;");
    expect(main).toContain("function completeTutorial()");
    expect(workflow).toContain('id="welcomeTutorial"');
    expect(workflow).toContain("myfin:onboarding:tutorial:v3");
  });

  it("requires an explicit transaction category and clears the category after each save", async () => {
    const html = await readRepoFile("app/index.html");
    const main = await readRepoFile("app/main.ts");
    expect(html).toContain('id="entryCategory" required><option value="">ምድብ ይምረጡ</option>');
    const renderer = main.match(/function renderCategoryOptions\(type: "income"\|"expense"\) \{([\s\S]*?)\n\}/)?.[1] ?? "";
    expect(renderer).toContain('<option value="" disabled selected>ምድብ ይምረጡ</option>');
    expect(renderer).toContain('select.value="";');
    expect(renderer).not.toContain("state.categories[type][0]");
    expect(main).toContain('$("entryForm").reset();\n      $("entryType").value="income";$("transferAccountField").hidden=true;\n      renderCategoryOptions("income");setEntryDateToday();');
  });

  it("provides report export controls and transaction detail navigation", async () => {
    const html = await readRepoFile("app/index.html");
    const main = await readRepoFile("app/main.ts");
    expect(html).toContain('id="exportReportCsv"');
    expect(html).toContain('id="exportReportXlsx"');
    expect(html).toContain('id="exportReportPdf"');
    expect(html).toContain("Choose a destination in Android Files");
    expect(html).toContain('id="transactionDetail"');
    expect(main).toContain("async function exportCurrentReport(format:ReportExportFormat)");
    expect(main).toContain("MyfinReportExport");
    expect(main).toContain("saved.bytes!==bytes.length");
    expect(main).toContain("function openTransactionDetail(id:string)");
    expect(main).toContain('data-open-transaction');
  });
});