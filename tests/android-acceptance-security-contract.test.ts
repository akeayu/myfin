import { describe, expect, it } from "vitest";
import { readFile } from "node:fs/promises";

describe("MYFIN Android acceptance security contract", () => {
  it("checks the registered USD account code on first install and after process restart", async () => {
    const main = await readFile(new URL("../app/main.ts", import.meta.url), "utf8");
    expect(main.match(/account\.code==="4000-USD"&&account\.currency==="USD"/g)).toHaveLength(2);
    expect(main).not.toMatch(/account\.code==="4000"&&account\.currency==="USD"/);
  });

  it("never emits unrestricted Logcat into CI output or acceptance artifacts", async () => {
    const script = await readFile(new URL("../scripts/android-owner-vault-acceptance.sh", import.meta.url), "utf8");
    expect(script.match(/adb logcat -d/g)).toHaveLength(1);
    expect(script).toContain("MYFIN_OWNER_ACCEPTANCE:I");
    expect(script).not.toContain("MYFIN_KEYVAULT_TRACE:I");
    expect(script).toContain("*:S");
    expect(script).toContain("[REDACTED_BASE64_SECRET]");
    expect(script).not.toContain("adb logcat -d -s");
  });
});
