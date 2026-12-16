import type { CapacitorConfig } from "@capacitor/cli";
const config: CapacitorConfig = {
  appId: "com.niway.app",
  appName: "NIWAY",
  webDir: "www-app",
  plugins: { CapacitorSQLite: { androidIsEncryption: true, iosIsEncryption: true } }
};
export default config;
