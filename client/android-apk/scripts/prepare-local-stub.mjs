#!/usr/bin/env node
/**
 * Pack HUD into Capacitor www (no server.url) + content/fixtures + Go apkhost for /api only.
 * WebView opens local assets → no «Не удалось открыть веб-страницу» if host is slow.
 * PvE live sim, PvP bots only.
 */
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, rmSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const repo = join(root, "..", "..");
const androidApp = join(root, "android", "app", "src", "main");
const assetsMythfel = join(androidApp, "assets", "mythfel");
const jni = join(androidApp, "jniLibs");
const battle = join(repo, "battle");
const capWww = join(root, "www");

function run(cmd, args, opts = {}) {
  console.log("+", cmd, args.join(" "));
  const r = spawnSync(cmd, args, { stdio: "inherit", cwd: opts.cwd || repo, env: { ...process.env, ...opts.env } });
  if (r.status !== 0) process.exit(r.status || 1);
}

// --- Capacitor www = full HUD (served by Cap, not by loopback) ---
rmSync(capWww, { recursive: true, force: true });
mkdirSync(capWww, { recursive: true });
console.log("copy web-hud public → client/android-apk/www");
cpSync(join(repo, "client", "web-hud", "public"), capWww, { recursive: true });
cpSync(join(repo, "content", "i18n", "ru_en.json"), join(capWww, "loc.json"));
mkdirSync(join(capWww, "apk-stub"), { recursive: true });
cpSync(join(root, "native-host", "fixtures", "liveops.json"), join(capWww, "apk-stub", "liveops.json"));
cpSync(join(root, "native-host", "fixtures", "starter.json"), join(capWww, "apk-stub", "starter.json"));
cpSync(join(root, "native-host", "fixtures", "mvp-state.json"), join(capWww, "apk-stub", "mvp-state.json"));
writeFileSync(
  join(capWww, "config.js"),
  `window.MYTHFEL_SHELL = ${JSON.stringify(
    { mode: "local_stub", apiOrigin: "http://127.0.0.1:18765", mvpBeta: true },
    null,
    2
  )};\n`
);
{
  const indexPath = join(capWww, "index.html");
  let html = readFileSync(indexPath, "utf8");
  if (!html.includes("config.js")) {
    html = html.replace(
      /<head>/i,
      `<head>\n  <script src="./config.js"></script>`
    );
    writeFileSync(indexPath, html);
  }
}

// --- Native host assets: content + fixtures only (no 69MB www extract on device) ---
rmSync(assetsMythfel, { recursive: true, force: true });
mkdirSync(join(assetsMythfel, "www"), { recursive: true });
mkdirSync(join(assetsMythfel, "content"), { recursive: true });
mkdirSync(join(assetsMythfel, "fixtures"), { recursive: true });
writeFileSync(
  join(assetsMythfel, "www", "index.html"),
  `<!DOCTYPE html><title>mythfel-apkhost</title><p>api-only</p>\n`
);
cpSync(join(repo, "content", "i18n", "ru_en.json"), join(assetsMythfel, "www", "loc.json"));
console.log("copy content → assets/mythfel/content");
cpSync(join(repo, "content"), join(assetsMythfel, "content"), { recursive: true });
console.log("copy fixtures");
cpSync(join(root, "native-host", "fixtures"), join(assetsMythfel, "fixtures"), { recursive: true });

const abis = [{ goarch: "arm64", abi: "arm64-v8a" }];
for (const a of abis) {
  const outDir = join(jni, a.abi);
  mkdirSync(outDir, { recursive: true });
  const out = join(outDir, "libmythfelhost.so");
  const env = {
    CGO_ENABLED: "0",
    GOOS: "android",
    GOARCH: a.goarch,
  };
  if (a.goarm) env.GOARM = a.goarm;
  run("go", ["build", "-o", out, "./cmd/apkhost"], { cwd: battle, env });
  console.log("built", out);
}

// No server.url — WebView loads Cap www; /api/* → loopback apkhost (app.js).
// CapacitorHttp patches fetch so https://localhost → http://127.0.0.1 works.
const config = {
  appId: "com.mythfel.game",
  appName: "Мифиус",
  webDir: "www",
  server: {
    cleartext: true,
    androidScheme: "http",
    allowNavigation: ["127.0.0.1", "localhost", "http://127.0.0.1", "http://localhost"],
  },
  android: {
    allowMixedContent: true,
    backgroundColor: "#110d0b",
  },
  plugins: {
    CapacitorHttp: {
      enabled: true,
    },
    StatusBar: {
      style: "DARK",
      backgroundColor: "#110d0b",
      overlaysWebView: true,
    },
  },
};
writeFileSync(join(root, "capacitor.config.json"), JSON.stringify(config, null, 2) + "\n");

console.log("prepare-local-stub done (Capacitor www + api-only apkhost)");
