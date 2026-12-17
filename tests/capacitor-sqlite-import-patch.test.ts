import { describe, expect, it } from "vitest";
import { patchImportFromJsonSource } from "../scripts/patch-capacitor-sqlite-export.mjs";

describe("Capacitor SQLite import schema patch", () => {
  it("restores sentinels at the final schema statement boundary", () => {
    const source = [
      "class ImportFromJson {",
      "    private ArrayList<String> createSchemaStatement(JsonSQLite jsonSQL) {",
      "        ArrayList<String> statements = new ArrayList<>();",
      "        return statements;",
      "    }",
      "",
      "    /**",
      "     * Create table schema from Json object",
      "     */",
      "    private ArrayList<String> createTableSchema() { return new ArrayList<>(); }",
      "}"
    ].join("\n");
    const patched = patchImportFromJsonSource(source);
    expect(patched).toContain("NIWAY_RESTORE_NESTED_PARENTHESES_V2");
    expect(patched).toContain("String restored = restoreEmbeddedCommas(original)");
    expect(patched).toContain("private String restoreEmbeddedCommas(String value)");
    expect(patched.indexOf("private String restoreEmbeddedCommas(String value)")).toBeGreaterThan(patched.indexOf("createTableSchema"));
    expect(patched).toContain("statements.set(i, restored)");
    expect(patched).toContain("NIWAY_SQLITE_SCHEMA_SENTINEL_RESTORE:PASS");
    expect(patchImportFromJsonSource(patched)).toBe(patched);
  });

  it("rejects an unknown importer layout instead of applying a partial patch", () => {
    expect(() => patchImportFromJsonSource("class ImportFromJson {}")).toThrow(/Unsupported/);
  });
});
