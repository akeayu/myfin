import { describe, expect, it } from "vitest";
import { readFile } from "node:fs/promises";

describe("Android owner-vault lifecycle policy", () => {
  it("does not treat WebView visibility or pagehide as a user lock request", async () => {
    const app = await readFile(new URL("../app/main.ts", import.meta.url), "utf8");
    expect(app).not.toContain('document.addEventListener("visibilitychange"');
    expect(app).not.toContain('window.addEventListener("pagehide"');
    expect(app).toContain("Native MainActivity.onStop handles genuine backgrounding");
  });

  it("locks only after the Activity leaves the foreground, not on transient pause", async () => {
    const patcher = await readFile(new URL("../scripts/patch-android-manifest.mjs", import.meta.url), "utf8");
    expect(patcher).toContain('const lockCall = name === "onStop" || name === "onDestroy"');
    expect(patcher).toContain('if ((name === "onStop" || name === "onDestroy")');
    expect(patcher).not.toContain('name === "onPause" || name === "onStop"');
  });

  it("translates form attributes and security settings into Amharic", async () => {
    const app = await readFile(new URL("../app/main.ts", import.meta.url), "utf8");
    const html = await readFile(new URL("../app/index.html", import.meta.url), "utf8");
    expect(app).toContain('"Language":"ቋንቋ"');
    expect(app).toContain('document.querySelectorAll<HTMLElement>("[placeholder],[title],[aria-label],[alt]")');
    expect(app).toContain('$("authTitle").textContent = localize(');
    expect(app).toContain('"Create your MYFIN account":"የMYFIN መለያዎን ይፍጠሩ"');
    expect(html).toContain('id="setPinForm"');
    expect(html).toContain('id="biometricSettingsButton"');
  });

  it("creates personal accounts first and removes organization-at-signup controls", async () => {
    const app = await readFile(new URL("../app/main.ts", import.meta.url), "utf8");
    const html = await readFile(new URL("../app/index.html", import.meta.url), "utf8");
    expect(app).toContain('accountKind:"personal" as const');
    expect(app).not.toContain('registerKind');
    expect(html).not.toContain('id="registerKind"');
    expect(html).toContain("Every new user starts with a personal account.");
  });

  it("keeps native session expiry independent from the one-minute health poll", async () => {
    const native = await readFile(new URL("../native/android/MyfinOwnerVaultPlugin.java", import.meta.url), "utf8");
    const app = await readFile(new URL("../app/main.ts", import.meta.url), "utf8");
    expect(native).toContain("12L*60L*60L*1000L");
    expect(app).toContain("},60000);");
    expect(app).toContain("if(!unlocked)void lockLocalWorkspace()");
  });
});
