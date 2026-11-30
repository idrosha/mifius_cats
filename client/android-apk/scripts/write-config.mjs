#!/usr/bin/env node
/**
 * Writes capacitor.config.json + www/config.js from WEB_APP_URL (HTTPS only).
 * Local www shell loads first (never silent black), then navigates to the live HUD.
 */
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const raw = (process.env.WEB_APP_URL || "").trim();
const url = raw.replace(/\/?$/, "/");

if (!/^https:\/\//i.test(url)) {
  console.error(
    "WEB_APP_URL must be an https:// URL (Amvera / live HUD). Example:\n" +
      "  WEB_APP_URL=https://your-app.amvera.io/ npm run build:apk"
  );
  process.exit(1);
}

let host;
try {
  host = new URL(url).hostname;
} catch {
  console.error("WEB_APP_URL is not a valid URL:", url);
  process.exit(1);
}

const allowNavigation = [
  host,
  "*.amvera.io",
  "*.trycloudflare.com",
  "localhost",
];

const config = {
  appId: "com.mythfel.game",
  appName: "Мифиус",
  webDir: "www",
  // Local shell first — remote URL via www/config.js navigation (shows error UI if dead).
  server: {
    androidScheme: "https",
    cleartext: false,
    allowNavigation,
    errorPath: "/index.html",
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
writeFileSync(
  join(root, "www", "config.js"),
  `window.MYTHFEL_SHELL = ${JSON.stringify({ webAppUrl: url }, null, 2)};\n`
);
console.log("capacitor.config.json + www/config.js →", url);
console.log("allowNavigation →", allowNavigation.join(", "));
