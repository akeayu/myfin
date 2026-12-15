import { describe, expect, it } from "vitest";
import { readFile } from "node:fs/promises";

describe("Amharic static UI localization", () => {
  it("provides an Amharic dictionary entry for every English-only visible HTML text node", async () => {
    const html = (await readFile(new URL("../app/index.html", import.meta.url), "utf8"))
      .replace(/<style[\\s\\S]*?<\\/style>/gi, "")
      .replace(/<script[\\s\\S]*?<\\/script>/gi, "");
    const app = await readFile(new URL("../app/main.ts", import.meta.url), "utf8");
    const dictionaryKeys = new Set([...app.matchAll(/"([^"]+)":\\s*"/g)].map(match => match[1]));
    const exempt = new Set(["MYFIN","English","USD","EUR","GBP","ETB","0.00 ETB","com.myfin.app","MY","SQLCipher + Android Keystore"]);
    const visibleText = [...html.matchAll(/>([^<>]+)</g)]
      .map(match => match[1].trim())
      .filter(value => /[A-Za-z]{2,}/.test(value) && !/[\\u1200-\\u137F]/.test(value) && !exempt.has(value));
    const missing = [...new Set(visibleText)].filter(value => !dictionaryKeys.has(value));
    expect(missing).toEqual([]);
  });
});
