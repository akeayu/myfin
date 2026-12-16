import type { CapacitorConfig } from "@capacitor/cli";
// NIWAY production Android display identity; retain the established application ID.
const config: CapacitorConfig = {
  appId: "com.myfin.app",
  appName: "NIWAY",
  webDir: "www-app",
  plugins: {
    CapacitorSQLite: { androidIsEncryption: true, iosIsEncryption: true }
  }
};
export default config;
