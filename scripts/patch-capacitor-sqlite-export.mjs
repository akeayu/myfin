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

export function patchExportToJsonSource(source){
  if(source.includes(marker))return source;
  const start=source.indexOf("    private String modEmbeddedParentheses(String sqlStmt) throws Exception {");
  const end=source.indexOf("\n    private List<Integer> getIndices",start);
  if(start<0||end<0)throw new Error("Unsupported @capacitor-community/sqlite ExportToJson.java; refusing an unsafe patch.");
  return source.slice(0,start)+javaMethod()+source.slice(end);
}

async function main(){
  const target=resolve("node_modules/@capacitor-community/sqlite/android/src/main/java/com/getcapacitor/community/database/sqlite/SQLite/ImportExportJson/ExportToJson.java");
  const source=await readFile(target,"utf8"),patched=patchExportToJsonSource(source);
  if(patched!==source)await writeFile(target,patched,"utf8");
  process.stdout.write("CAPACITOR_SQLITE_NESTED_PARENS_PATCH=PASS\n");
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)await main();
