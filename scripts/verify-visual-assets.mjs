import { readFile, access } from "node:fs/promises";
const must=[["app/index.html",["/styles/myfin.css","/brand/myfin-mark.svg","/icons.svg#","id=\"themeMode\""]],["app/main.ts",["MYFIN_VISUAL_ACCEPTANCE:PASS","localStorage.setItem(\"myfin.theme\"","/icons.svg#"]],["app/styles/myfin.css",["data-theme=\"light\"","prefers-reduced-motion","chart-bars","focus-visible"]],["app/public/icons.svg",["layout-dashboard","shield-check","hand-coins","calendar-days"]],["app/public/brand/myfin-mark.svg",["viewBox","stroke"]]];
for(const [path,needles] of must){const s=await readFile(path,"utf8");for(const n of needles)if(!s.includes(n))throw new Error(path+" missing required visual feature: "+n);}
for(const path of ["app/public/brand/myfin-wordmark.svg","scripts/install-android-brand-assets.mjs"])await access(path);
console.log("PASS: MYFIN visual source assets, themes, icon pack and responsive styles are present.");
