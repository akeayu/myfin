import { describe, expect, it } from "vitest";
import { patchImportFromJsonSource } from "../scripts/patch-capacitor-sqlite-export.mjs";

describe("Capacitor SQLite import schema patch", () => {
  it("restores nested-parenthesis comma sentinels at all schema-value append sites", () => {
    const anchor = "    private ArrayList<String> createTableSchema(ArrayList<JsonColumn> mSchema, String tableName) {";
    const append = ".append(mSchema.get(j).getValue())";
    const source = [
      "class ImportFromJson {",
      "    private ArrayList<String> createTableSchema(ArrayList<JsonColumn> mSchema, String tableName) {",
      ...Array.from({ length: 6 }, () => "        stmt = new StringBuilder(stmt).append(mSchema.get(j).getValue()).toString();"),
      "    }",
      "}"
    ].join("\n");
    expect(source).toContain(anchor);
    expect(source.split(append).length - 1).toBe(6);
    const patched = patchImportFromJsonSource(source);
    expect(patched).toContain("NIWAY_RESTORE_NESTED_PARENTHESES_V1");
    expect(patched.split("restoreEmbeddedCommas(mSchema.get(j).getValue())").length - 1).toBe(6);
    expect(patched).toContain("result.append(ch == '§' ? ',' : ch)");
    expect(patchImportFromJsonSource(patched)).toBe(patched);
  });

  it("rejects an unknown importer layout instead of applying a partial patch", () => {
    expect(() => patchImportFromJsonSource("class ImportFromJson {}")).toThrow(/Unsupported/);
  });
});
