#!/usr/bin/env node
/**
 * Build debug APK.
 * Default: LOCAL stub host in-APK (PvE + PvP bots).
 * Optional remote: WEB_APP_URL=https://… LOCAL_STUB=0 node scripts/build-apk.mjs
 */
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const repoRoot = join(root, "..", "..");
const artifacts = join(repoRoot, "artifacts", "android-apk");
const localStub = process.env.LOCAL_STUB !== "0";

function run(cmd, args, opts = {}) {
  console.log("+", cmd, args.join(" "));
  const r = spawnSync(cmd, args, { stdio: "inherit", cwd: opts.cwd || root, env: process.env, shell: false });
  if (r.status !== 0) process.exit(r.status || 1);
}

if (localStub) {
  run(process.execPath, [join(root, "scripts", "prepare-local-stub.mjs")]);
} else {
  run(process.execPath, [join(root, "scripts", "write-config.mjs")]);
}

run("npx", ["cap", "sync", "android"]);

const gradlew = join(root, "android", "gradlew");
if (!existsSync(gradlew)) {
  console.error("android/gradlew missing — run: npx cap add android");
  process.exit(1);
}

run(gradlew, ["assembleDebug", "--no-daemon"], { cwd: join(root, "android") });

const apkSrc = join(root, "android", "app", "build", "outputs", "apk", "debug", "app-debug.apk");
if (!existsSync(apkSrc)) {
  console.error("APK not found:", apkSrc);
  process.exit(1);
}

mkdirSync(artifacts, { recursive: true });
const apkDst = join(artifacts, "mythfel-mvp-debug.apk");
copyFileSync(apkSrc, apkDst);
console.log("APK →", apkDst);
console.log(localStub ? "mode → LOCAL_STUB (127.0.0.1 apkhost)" : "mode → WEB_APP_URL " + (process.env.WEB_APP_URL || ""));
