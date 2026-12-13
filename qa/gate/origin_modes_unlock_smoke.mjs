/**
 * D-116: dungeon / raid / guild war are live Origin entries, not Soon.
 * Usage: node qa/gate/origin_modes_unlock_smoke.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const app = fs.readFileSync(path.join(root, "client/web-hud/public/app.js"), "utf8");

let fail = 0;
function ok(m) {
  console.log(`PASS  ${m}`);
}
function bad(m) {
  fail += 1;
  console.error(`FAIL  ${m}`);
}

if (!/"boss_dungeon"/.test(app.split("const MVP_HIDDEN_TABS")[1].split("]);")[0])) {
  ok("mvp hidden tabs skip boss_dungeon");
} else bad("boss_dungeon still in MVP_HIDDEN_TABS");

if (!/"raid_battle"/.test(app.split("const MVP_HIDDEN_TABS")[1].split("]);")[0])) {
  ok("mvp hidden tabs skip raid_battle");
} else bad("raid_battle still in MVP_HIDDEN_TABS");

const pages = app.slice(app.indexOf("function originBattlesPages"), app.indexOf("function originBattlesPages") + 1800);
if (pages.includes('id: "dungeon"') && !/id: "dungeon"[\s\S]{0,220}soon:\s*true/.test(pages)) {
  ok("battles hub dungeon not Soon");
} else bad("dungeon still Soon on Бои");
if (pages.includes('id: "raid"') && !/id: "raid"[\s\S]{0,220}soon:\s*true/.test(pages)) {
  ok("battles hub raid not Soon");
} else bad("raid still Soon on Бои");
if (pages.includes('id: "guild"') && !/id: "guild"[\s\S]{0,220}soon:\s*true/.test(pages)) {
  ok("battles hub guild war not Soon");
} else bad("guild war still Soon on Бои");

if (app.includes('navigate("boss_dungeon"') && app.includes('navigate("boss_raid"') && app.includes('navigate("guild_battle"')) {
  ok("Бои cards navigate dungeon/raid/guild");
} else bad("missing mode navigate");

if (app.includes('m === "practice" || m === "guild_demo"') && app.includes('battleMode === "guild_demo"')) {
  ok("guild_demo uses practice 3v3 plan + fight HUD");
} else bad("guild_demo still falls through to Mythmir");

if (app.includes("function syncMythfelPohodyShell") && app.includes('data-gvg-start="1"')) {
  ok("Origin pohody shell + GvG fight CTA");
} else bad("missing Origin lobby / GvG CTA");

if (
  app.includes('data-ox-pohody="bots"') &&
  app.includes('data-ox-pohody="start"') &&
  app.includes('data-ox-pohody="squad"') &&
  app.includes("mfOxPohodySquadSheet") &&
  app.includes("function fillOriginPohodySquadSheet")
) {
  ok("pohody bots + squad pick + start CTA");
} else bad("missing bots, squad pick or start");

const submitFinally = app.slice(app.indexOf("async function submitAction"), app.indexOf("async function submitAction") + 4200);
if ((submitFinally.match(/renderRaidBattleStub\(\)/g) || []).length >= 2) {
  ok("raid hand repaints after SubmitAction");
} else bad("raid tray stays busy after SubmitAction");

if (fail) {
  console.error(`origin_modes_unlock_smoke: ${fail} failed`);
  process.exit(1);
}
console.log("origin_modes_unlock_smoke: ok");
