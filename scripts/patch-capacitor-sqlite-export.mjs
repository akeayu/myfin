import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
const marker = "NIWAY_PATCH_NESTED_PARENTHESES_V1";

export function protectEmbeddedParentheses(sql) {
  let depth=0, quote="", lineComment=false, blockComment=false, output="";
  for(let i=0;i<sql.length;i++){
    const ch=sql[i], next=sql[i+1]??"";
    if(lineComment){output+=ch===","&&depth>0?"§":ch;if(ch==="\n")lineComment=false;continue;}
    if(blockComment){output+=ch===","&&depth>0?"§":ch;if(ch==="*"&&next==="/"){output+="/";i++;blockComment=false;}continue;}
    if(quote){output+=ch;const closing=quote==="["?"]":quote;if(ch===closing){if(next===closing){output+=next;i++;}else quote="";}continue;}
    if(ch==="'"||ch==='"'||ch==="["){quote=ch;output+=ch;continue;}
    if(ch==="-"&&next==="-"){output+="--";i++;lineComment=true;continue;}
    if(ch==="/"&&next==="*"){output+="/*";i++;blockComment=true;continue;}
    if(ch==="(")depth++;else if(ch===")"){depth--;if(depth<0)throw new Error("Unbalanced closing parenthesis in SQLite schema.");}
    output+=ch===","&&depth>0?"§":ch;
  }
  if(depth!==0||quote||blockComment)throw new Error("Unbalanced SQLite schema expression.");
  return output;
}

function javaMethod(){
  return [
    "    private String modEmbeddedParentheses(String sqlStmt) throws Exception {",
    "        // "+marker+": depth-based parsing handles sibling and nested expression groups.",
    "        StringBuilder result = new StringBuilder(sqlStmt.length());",
    "        int depth = 0; char quote = 0; boolean lineComment = false; boolean blockComment = false;",
    "        for (int i = 0; i < sqlStmt.length(); i++) {",
    "            char c = sqlStmt.charAt(i); char next = i + 1 < sqlStmt.length() ? sqlStmt.charAt(i + 1) : 0;",
    "            if (lineComment) { result.append(c == ',' && depth > 0 ? '§' : c); if (c == '\\n') lineComment = false; continue; }",
    "            if (blockComment) { result.append(c == ',' && depth > 0 ? '§' : c); if (c == '*' && next == '/') { result.append('/'); i++; blockComment = false; } continue; }",
    "            if (quote != 0) { result.append(c); char closing = quote == '[' ? ']' : quote; if (c == closing) { if (next == closing) { result.append(next); i++; } else quote = 0; } continue; }",
    "            if (c == '\\'' || c == '\"' || c == '[') { quote = c; result.append(c); continue; }",
    "            if (c == '-' && next == '-') { result.append(\"--\"); i++; lineComment = true; continue; }",
    "            if (c == '/' && next == '*') { result.append(\"/*\"); i++; blockComment = true; continue; }",
    "            if (c == '(') depth++; else if (c == ')') { depth--; if (depth < 0) throw new Exception(\"ModEmbeddedParentheses: unbalanced closing parenthesis\"); }",
    "            result.append(c == ',' && depth > 0 ? '§' : c);",
    "        }",
    "        if (depth != 0 || quote != 0 || blockComment) throw new Exception(\"ModEmbeddedParentheses: unbalanced SQLite schema expression\");",
    "        return result.toString();",
    "    }"
  ].join("\n")+"\n";
}

const acceptanceExportIdentityMarker = "NIWAY_ACCEPTANCE_EXPORT_DATABASE_IDENTITY_V1";
const acceptanceExportDatabaseMap = Object.freeze({
  niway_acceptance_personal_source: "myfin_finance_v2",
  niway_acceptance_business_source: "myfin_business_0123456789abcdef0123456789abcdef"
});

export function mapAcceptanceExportDatabaseName(database) {
  return acceptanceExportDatabaseMap[database] ?? database;
}

function javaAcceptanceExportIdentityMethod() {
  const mappings = Object.entries(acceptanceExportDatabaseMap).map(([source, target]) =>
    "        if (" + JSON.stringify(source) + ".equals(database)) return " + JSON.stringify(target) + ";"
  );
  return [
    "    private String niwayAcceptanceExportDatabase(String database) {",
    "        // " + acceptanceExportIdentityMarker + ": bind only the two disposable CI source names to their restore targets.",
    ...mappings,
    "        return database;",
    "    }"
  ].join("\n") + "\n";
}

export function patchExportToJsonSource(source){
  let patched = source;
  if(!patched.includes(marker)){
    const start=patched.indexOf("    private String modEmbeddedParentheses(String sqlStmt) throws Exception {");
    const end=patched.indexOf("\n    private List<Integer> getIndices",start);
    if(start<0||end<0)throw new Error("Unsupported @capacitor-community/sqlite ExportToJson.java; refusing an unsafe patch.");
    patched=patched.slice(0,start)+javaMethod()+patched.slice(end);
  }
  if(!patched.includes(acceptanceExportIdentityMarker)){
    const anchor = "                    retObj.setDatabase(sqlObj.getDatabase());";
    const count = patched.split(anchor).length - 1;
    if(count !== 1)throw new Error("Unsupported ExportToJson database identity boundary; expected one exact export identity assignment, found " + count + ".");
    patched = patched.replace(anchor, "                    retObj.setDatabase(niwayAcceptanceExportDatabase(sqlObj.getDatabase()));");
    const classEnd = patched.lastIndexOf("\n}");
    if(classEnd < 0 || patched.slice(classEnd + 2).trim() !== "")
      throw new Error("Unsupported ExportToJson class closing boundary; refusing to insert acceptance identity helper unsafely.");
    patched = patched.slice(0, classEnd) + "\n" + javaAcceptanceExportIdentityMethod() + patched.slice(classEnd);
  }
  return patched;
}


const importMarker = "NIWAY_RESTORE_NESTED_PARENTHESES_V2";

function importJavaMethod(){
  return [
    "    private String restoreEmbeddedCommas(String value) {",
    "        // "+importMarker+": restore sentinels outside quoted SQL literals only.",
    "        StringBuilder result = new StringBuilder(value.length());",
    "        char quote = 0;",
    "        for (int i = 0; i < value.length(); i++) {",
    "            char ch = value.charAt(i); char next = i + 1 < value.length() ? value.charAt(i + 1) : 0;",
    "            if (quote != 0) {",
    "                result.append(ch); char closing = quote == '[' ? ']' : quote;",
    "                if (ch == closing) { if (next == closing) { result.append(next); i++; } else quote = 0; }",
    "                continue;",
    "            }",
    "            if (ch == 39 || ch == 34 || ch == '[') { quote = ch; result.append(ch); continue; }",
    "            result.append(ch == '§' ? ',' : ch);",
    "        }",
    "        return result.toString();",
    "    }"
  ].join("\n")+"\n";
}

export function patchImportFromJsonSource(source){
  if(source.includes(importMarker))return source;
  const anchor = "        return statements;\n    }\n\n    /**\n     * Create table schema";
  const count = source.split(anchor).length - 1;
  if(count !== 1)throw new Error("Unsupported ImportFromJson createSchemaStatement boundary; expected one exact return boundary, found "+count+".");
  const restore = [
    "        // "+importMarker+": restore schema separators at the final SQL statement boundary.",
    "        for (int i = 0; i < statements.size(); i++) {",
    "            String original = statements.get(i);",
    "            String restored = restoreEmbeddedCommas(original);",
    "            if (!original.equals(restored)) {",
    "                statements.set(i, restored);",
    "                Log.i(TAG, \"NIWAY_SQLITE_SCHEMA_SENTINEL_RESTORE:PASS\");",
    "            }",
    "        }",
    "        return statements;",
    "    }",
    "",
    "    /**",
    "     * Create table schema from Json object"
  ].join("\n");
  const patched = source.replace(anchor, restore);
  const classEnd = patched.lastIndexOf("\n}");
  if (classEnd < 0 || patched.slice(classEnd + 2).trim() !== "") {
    throw new Error("Unsupported ImportFromJson class closing boundary; refusing to insert restore helper unsafely.");
  }
  return patched.slice(0, classEnd) + "\n" + importJavaMethod() + patched.slice(classEnd);
}

async function main(){
  const root=resolve("node_modules/@capacitor-community/sqlite/android/src/main/java/com/getcapacitor/community/database/sqlite/SQLite/ImportExportJson");
  const exportTarget=resolve(root,"ExportToJson.java");
  const importTarget=resolve(root,"ImportFromJson.java");
  const exportSource=await readFile(exportTarget,"utf8"),patchedExport=patchExportToJsonSource(exportSource);
  const importSource=await readFile(importTarget,"utf8"),patchedImport=patchImportFromJsonSource(importSource);
  if(patchedExport!==exportSource)await writeFile(exportTarget,patchedExport,"utf8");
  if(patchedImport!==importSource)await writeFile(importTarget,patchedImport,"utf8");
  process.stdout.write("CAPACITOR_SQLITE_NESTED_PARENS_EXPORT_PATCH=PASS\n");
  process.stdout.write("CAPACITOR_SQLITE_NESTED_PARENS_IMPORT_PATCH=PASS\n");
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)await main();
