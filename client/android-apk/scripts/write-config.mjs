#!/usr/bin/env node
/**
 * Writes capacitor.config.json from WEB_APP_URL (HTTPS only).
 * Usage: WEB_APP_URL=https://… node scripts/write-config.mjs
 */
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const url = (process.env.WEB_APP_URL || "").trim().replace(/\/?$/, "/");

if (!/^https:\/\//i.test(url)) {
  console.error(
    "WEB_APP_URL must be an https:// URL (Amvera / live HUD). Example:\n" +
      "  WEB_APP_URL=https://your-app.amvera.io/ npm run build:apk"
  );
  process.exit(1);
}

const config = {
  appId: "com.mythfel.game",
  appName: "Мифиус",
  webDir: "www",
  server: {
    url,
    cleartext: false,
    androidScheme: "https",
  },
  android: {
    allowMixedContent: false,
    backgroundColor: "#110d0b",
  },
  plugins: {
    StatusBar: {
      style: "DARK",
      backgroundColor: "#110d0b",
      overlaysWebView: true,
    },
  },
};

writeFileSync(join(root, "capacitor.config.json"), JSON.stringify(config, null, 2) + "\n");
console.log("capacitor.config.json → server.url =", url);
