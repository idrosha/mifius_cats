#!/usr/bin/env node
/**
 * Mobile-fit smoke for Mythfel HUD (D-065 viewports).
 * Usage: HUD_URL=http://127.0.0.1:8088/ node scripts/mobile-fit-smoke.mjs
 */
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const outDir = join(root, "artifacts", "android-apk", "mobile-fit");
mkdirSync(outDir, { recursive: true });

const HUD_URL = (process.env.HUD_URL || "http://127.0.0.1:8088/").replace(/\/?$/, "/");
const viewports = [
  { name: "p360", width: 360, height: 740, isMobile: true, hasTouch: true },
  { name: "p390", width: 390, height: 844, isMobile: true, hasTouch: true },
  { name: "p430", width: 430, height: 932, isMobile: true, hasTouch: true },
  { name: "l844", width: 844, height: 390, isMobile: true, hasTouch: true },
];

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/local/bin/google-chrome",
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

const report = [];
let failed = 0;

for (const vp of viewports) {
  const context = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    deviceScaleFactor: 2,
    isMobile: vp.isMobile,
    hasTouch: vp.hasTouch,
    userAgent:
      "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36 MythfelMobileFitSmoke",
  });
  const page = await context.newPage();
  await page.goto(HUD_URL, { waitUntil: "domcontentloaded", timeout: 60000 });
  // Wait for HUD ready or splash timeout
  await page.waitForFunction(
    () => document.body.classList.contains("is-hud-ready") || document.getElementById("app"),
    null,
    { timeout: 45000 }
  ).catch(() => {});
  await page.waitForTimeout(1200);

  const metrics = await page.evaluate(() => {
    const app = document.getElementById("app");
    const nav = document.getElementById("appNav");
    const vpMeta = document.querySelector('meta[name="viewport"]')?.content || "";
    const docW = document.documentElement.clientWidth;
    const docH = document.documentElement.clientHeight;
    const scrollW = document.documentElement.scrollWidth;
    const appBox = app ? app.getBoundingClientRect() : null;
    const navBox = nav ? nav.getBoundingClientRect() : null;
    const portraitMQ = window.matchMedia("(max-width: 767px) and (orientation: portrait)").matches;
    // Sample primary-ish buttons / tabs
    const samples = [];
    for (const sel of ["#appNav button", "#appNav a", "[data-action]", "button.primary", ".mf-cta", "#appSubTabs button"]) {
      for (const el of document.querySelectorAll(sel)) {
        const r = el.getBoundingClientRect();
        if (r.width < 2 || r.height < 2) continue;
        samples.push({
          sel,
          w: Math.round(r.width),
          h: Math.round(r.height),
          top: Math.round(r.top),
          visible: r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth,
        });
        if (samples.length >= 12) break;
      }
      if (samples.length >= 12) break;
    }
    const minTouch = samples.length
      ? Math.min(...samples.filter((s) => s.visible).map((s) => Math.min(s.w, s.h)))
      : null;
    return {
      vpMeta,
      docW,
      docH,
      scrollW,
      overflowX: scrollW - docW,
      appH: appBox ? Math.round(appBox.height) : null,
      appW: appBox ? Math.round(appBox.width) : null,
      navH: navBox ? Math.round(navBox.height) : null,
      navVisible: !!(navBox && navBox.height > 0),
      portraitMQ,
      minTouch,
      sampleCount: samples.length,
      bodyReady: document.body.classList.contains("is-hud-ready"),
    };
  });

  const shot = join(outDir, `${vp.name}.png`);
  await page.screenshot({ path: shot, fullPage: false });

  const checks = [];
  const ok = (name, pass, detail) => {
    checks.push({ name, pass: !!pass, detail });
    if (!pass) failed += 1;
  };
  ok("viewport-meta-device-width", /width\s*=\s*device-width/i.test(metrics.vpMeta), metrics.vpMeta);
  ok("no-severe-h-overflow", metrics.overflowX <= 8, `overflowX=${metrics.overflowX}`);
  ok("app-fills-width", metrics.appW == null || Math.abs(metrics.appW - vp.width) <= 4, `appW=${metrics.appW}`);
  if (vp.height > vp.width) {
    ok("portrait-mq", metrics.portraitMQ, `portraitMQ=${metrics.portraitMQ}`);
  }
  ok("touch-or-nav-present", metrics.navVisible || metrics.sampleCount > 0, `nav=${metrics.navVisible} samples=${metrics.sampleCount}`);
  if (metrics.minTouch != null && vp.height > vp.width) {
    // Portrait only (D-065 PHONE PORTRAIT). Landscape keeps wide chrome.
    ok("min-touch-ge-40", metrics.minTouch >= 40, `minTouch=${metrics.minTouch}`);
  }

  report.push({ viewport: vp, metrics, checks, shot });
  await context.close();
}

await browser.close();

const summaryPath = join(outDir, "report.json");
writeFileSync(summaryPath, JSON.stringify({ HUD_URL, failed, report }, null, 2));
console.log(JSON.stringify({ HUD_URL, failed, outDir, cases: report.map((r) => ({
  name: r.viewport.name,
  fail: r.checks.filter((c) => !c.pass).map((c) => c.name),
  overflowX: r.metrics.overflowX,
  minTouch: r.metrics.minTouch,
  portraitMQ: r.metrics.portraitMQ,
})) }, null, 2));
process.exit(failed ? 1 : 0);
