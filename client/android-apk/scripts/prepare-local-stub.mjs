#!/usr/bin/env node
/**
 * Pack HUD + content + fixtures + Go apkhost binaries into the Android project
 * for offline local-stub APK (PvE live sim, PvP bots only).
 */
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, rmSync, existsSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const repo = join(root, "..", "..");
const androidApp = join(root, "android", "app", "src", "main");
const assetsMythfel = join(androidApp, "assets", "mythfel");
const jni = join(androidApp, "jniLibs");
const battle = join(repo, "battle");

function run(cmd, args, opts = {}) {
  console.log("+", cmd, args.join(" "));
  const r = spawnSync(cmd, args, { stdio: "inherit", cwd: opts.cwd || repo, env: { ...process.env, ...opts.env } });
  if (r.status !== 0) process.exit(r.status || 1);
}

rmSync(assetsMythfel, { recursive: true, force: true });
mkdirSync(join(assetsMythfel, "www"), { recursive: true });
mkdirSync(join(assetsMythfel, "content"), { recursive: true });
mkdirSync(join(assetsMythfel, "fixtures"), { recursive: true });

console.log("copy web-hud public → assets/mythfel/www");
cpSync(join(repo, "client", "web-hud", "public"), join(assetsMythfel, "www"), { recursive: true });
console.log("copy content → assets/mythfel/content");
cpSync(join(repo, "content"), join(assetsMythfel, "content"), { recursive: true });
// HUD boot fetches /loc.json (server.mjs alias of content/i18n/ru_en.json).
cpSync(join(repo, "content", "i18n", "ru_en.json"), join(assetsMythfel, "www", "loc.json"));
console.log("copy fixtures");
cpSync(join(root, "native-host", "fixtures"), join(assetsMythfel, "fixtures"), { recursive: true });

// CGO_ENABLED=0 works for android/arm64; 32-bit arm + android/amd64 need cgo.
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

// Capacitor local stub config (cleartext loopback host).
const config = {
  appId: "com.mythfel.game",
  appName: "Мифиус",
  webDir: "www",
  server: {
    url: "http://127.0.0.1:18765/",
    cleartext: true,
    androidScheme: "http",
    allowNavigation: ["127.0.0.1", "localhost"],
  },
  android: {
    allowMixedContent: true,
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
  `window.MYTHFEL_SHELL = ${JSON.stringify({ mode: "local_stub", webAppUrl: "http://127.0.0.1:18765/" }, null, 2)};\n`
);
writeFileSync(
  join(root, "www", "index.html"),
  `<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"/><title>Мифиус</title>
<style>html,body{margin:0;height:100%;background:#110d0b;color:#eae1db;font-family:system-ui,sans-serif;display:grid;place-items:center} .spin{width:1.5rem;height:1.5rem;border-radius:50%;border:2.5px solid rgba(234,225,219,.28);border-top-color:#fdba45;animation:s .7s linear infinite}@keyframes s{to{transform:rotate(360deg)}}</style></head>
<body><div style="text-align:center"><div class="spin"></div><p style="margin-top:1rem;color:#fdba45">Мифиус · local stub</p><p style="opacity:.7;font-size:.85rem">Поднимаем PvE / PvP-боты…</p></div>
<script>/* Capacitor server.url loads apkhost; this page is only a fallback. */</script></body></html>\n`
);

console.log("prepare-local-stub done");
