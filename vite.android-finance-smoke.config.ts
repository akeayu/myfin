import { defineConfig } from "vite";
export default defineConfig({
  root:"app",
  build:{
    outDir:"../www-app",
    emptyOutDir:true,
    target:"es2022",
    rollupOptions:{input:"android-finance-persistence-smoke.html"}
  }
});
