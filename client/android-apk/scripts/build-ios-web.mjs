#!/usr/bin/env node
/**
 * Pack HUD into iPhone solo web zip (no IPA on Linux — needs macOS+Xcode for TestFlight).
 * Same local-stub HUD as Android APK www; open in Safari → Add to Home Screen.
 *
 * Out:
 *   artifacts/ios-web/mythfel-mvp-ios-web.zip
 *   artifacts/mobile-solo/mythfel-iphone-solo-web.zip
 */
import { cpSync, mkdirSync, rmSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const repo = join(root, "..", "..");
const staging = join(repo, "artifacts", "ios-web", "_staging", "mythfel-mvp-ios-web");
const outDir = join(repo, "artifacts", "ios-web");
const soloDir = join(repo, "artifacts", "mobile-solo");
const zipName = "mythfel-mvp-ios-web.zip";
const soloZipName = "mythfel-iphone-solo-web.zip";

function run(cmd, args, cwd) {
  console.log("+", cmd, args.join(" "));
  const r = spawnSync(cmd, args, { stdio: "inherit", cwd });
  if (r.status !== 0) process.exit(r.status || 1);
}

rmSync(join(repo, "artifacts", "ios-web", "_staging"), { recursive: true, force: true });
mkdirSync(staging, { recursive: true });

console.log("copy web-hud public → staging");
cpSync(join(repo, "client", "web-hud", "public"), staging, { recursive: true });
cpSync(join(repo, "content", "i18n", "ru_en.json"), join(staging, "loc.json"));

mkdirSync(join(staging, "apk-stub"), { recursive: true });
for (const f of ["liveops.json", "starter.json", "mvp-state.json"]) {
  cpSync(join(root, "native-host", "fixtures", f), join(staging, "apk-stub", f));
}

// Static /content/* for campaign/dungeon without apkhost.
mkdirSync(join(staging, "content"), { recursive: true });
cpSync(join(repo, "content"), join(staging, "content"), { recursive: true });

// Offline fixtures: no loopback apkhost on a real iPhone.
writeFileSync(
  join(staging, "config.js"),
  `window.MYTHFEL_SHELL = ${JSON.stringify(
    { mode: "local_stub", apiOrigin: "", mvpBeta: true, offline: true },
    null,
    2,
  )};\n`,
);

{
  const indexPath = join(staging, "index.html");
  let html = readFileSync(indexPath, "utf8");
  if (!html.includes("config.js")) {
    html = html.replace(/<head>/i, `<head>\n  <script src="./config.js"></script>`);
    writeFileSync(indexPath, html);
  }
}

writeFileSync(
  join(staging, "INSTALL-IOS.txt"),
  `Мифиус — iPhone solo package (stubs)
====================================

IPA / TestFlight на Linux не собирается (нужен macOS + Xcode).
Этот zip = тот же HUD + local stub, что в Android APK www (D-091 breeding demo included).

Как тестить на iPhone:
1) Распакуй zip и отдай папку mythfel-mvp-ios-web через HTTPS/LAN static server
   (в той же Wi‑Fi, что и телефон).
2) Safari → URL (можно добавить ?apk_local=1) → «Поделиться» → «На экран „Домой“».
3) Ориентация: landscape. Portrait = rotate gate.
4) Режимы: Практика / Мифмир / Арена (PvP боты). Скрещевание = локальный демо-ритуал
   (ранг 9 seed · strip · yarn reveal; Phase 6 = сервер SoT).
5) Бой/API без apkhost ограничены stubs — для полного sim нужен Android APK или remote HUD.

Сборка: cd client/android-apk && npm run build:ios-web
Артефакты:
  artifacts/ios-web/mythfel-mvp-ios-web.zip
  artifacts/mobile-solo/mythfel-iphone-solo-web.zip
`,
);

mkdirSync(outDir, { recursive: true });
mkdirSync(soloDir, { recursive: true });
const zipPath = join(outDir, zipName);
const soloZipPath = join(soloDir, soloZipName);
if (existsSync(zipPath)) rmSync(zipPath);
if (existsSync(soloZipPath)) rmSync(soloZipPath);

run("zip", ["-qr", zipPath, "mythfel-mvp-ios-web"], join(repo, "artifacts", "ios-web", "_staging"));
cpSync(zipPath, soloZipPath);
rmSync(join(repo, "artifacts", "ios-web", "_staging"), { recursive: true, force: true });

const size = Math.round(readFileSync(zipPath).length / (1024 * 1024));
console.log(`OK ${zipPath} (~${size}MB)`);
console.log(`OK ${soloZipPath}`);
