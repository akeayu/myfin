import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
const entry=fileURLToPath(new URL("./app/android-finance-persistence-smoke.html",import.meta.url));
export default defineConfig({
  root:"app",
  build:{
    outDir:"../www-app",
    emptyOutDir:true,
    target:"es2022",
    rollupOptions:{input:{index:entry}}
  }
});
