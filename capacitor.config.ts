import type { CapacitorConfig } from "@capacitor/cli";

// NIWAY application configuration.
// Keep the established Android application ID for in-place upgrades and
// continuity of the existing app's private data; NIWAY is the user-facing name.
const config: CapacitorConfig = {
  appId: "com.myfin.app",
  appName: "NIWAY",
  webDir: "www-app",
  plugins: {
    CapacitorSQLite: {
      androidIsEncryption: true,
      iosIsEncryption: true
    }
  }
};

export default config;
