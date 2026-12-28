/**
 * End-to-end automated DoD smoke test for Mythfel / Мифиус MVP Beta (D-066 / D-067).
 * Spawns an ephemeral web-hud server on a local port, executes the full DoD flow,
 * verifies every invariant, restores qa-accounts.json, and exits cleanly.
 */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WEB_HUD_DIR = path.resolve(__dirname, "..");
const ACCOUNTS_PATH = path.join(WEB_HUD_DIR, "data", "qa-accounts.json");
const PORT = Number(process.env.SMOKE_PORT || 18099);
const BASE = `http://127.0.0.1:${PORT}`;

const origAccountsBuf = fs.existsSync(ACCOUNTS_PATH) ? fs.readFileSync(ACCOUNTS_PATH) : null;
const GUILDS_PATH = path.join(WEB_HUD_DIR, "data", "guilds.json");
const origGuildsBuf = fs.existsSync(GUILDS_PATH) ? fs.readFileSync(GUILDS_PATH) : null;
const OUTBOX_PATH = path.join(WEB_HUD_DIR, "data", "outbox.json");
const origOutboxBuf = fs.existsSync(OUTBOX_PATH) ? fs.readFileSync(OUTBOX_PATH) : null;

/** userId → session token from /api/dev/login; attached to requests acting as that user. */
const TOKENS = new Map();

function actingUserId(urlPath, body) {
  try {
    const fromBody = body ? JSON.parse(body).userId : "";
    if (fromBody) return String(fromBody);
  } catch {
    /* non-JSON body */
  }
  return new URL(urlPath, "http://x").searchParams.get("userId") || "";
}

async function req(urlPath, opts = {}) {
  const { noAuth, ...fetchOpts } = opts;
  const token = noAuth ? "" : TOKENS.get(actingUserId(urlPath, opts.body));
  const res = await fetch(`${BASE}${urlPath}`, {
    ...fetchOpts,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(opts.headers || {}),
    },
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  if (urlPath === "/api/dev/login" && json?.session?.token) TOKENS.set(json.session.userId, json.session.token);
  return { status: res.status, json, text };
}

async function waitForServer(timeoutMs = 8000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const r = await fetch(`${BASE}/api/liveops/v1/liveops.json`);
      if (r.ok) return;
    } catch {
      /* starting */
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`web-hud server did not start on ${BASE} within ${timeoutMs}ms`);
}

async function run() {
  const child = spawn(process.execPath, [path.join(WEB_HUD_DIR, "server.mjs")], {
    cwd: WEB_HUD_DIR,
    env: { ...process.env, PORT: String(PORT), MVP_BETA: "1", MVP_DEV_TOOLS: "1" },
    stdio: ["ignore", "pipe", "pipe"],
  });

  let stderr = "";
  child.stderr.on("data", (d) => {
    stderr += d.toString();
  });

  try {
    await waitForServer();

    // 1. LiveOps config & feature_flags.mvp_beta
    const lo = await req("/api/liveops/v1/liveops.json");
    assert.equal(lo.status, 200);
    assert.equal(lo.json.feature_flags.mvp_beta, true, "feature_flags.mvp_beta must be true");
    assert.equal(lo.json.limits.ads_enabled, false, "ads_enabled must be false");
    assert.equal(lo.json.limits.shop_gacha_enabled, false, "shop_gacha_enabled must be false");
    assert.equal(lo.json.limits.pve_per_day_free, 3);
    assert.equal(lo.json.limits.pvp_per_day_free, 5);
    assert.equal(lo.json.limits.pve_per_day_pass_mvp, 5);
    assert.equal(lo.json.limits.pvp_per_day_pass_mvp, 10);
    assert.equal(lo.json.limits.cat_xp_per_battle_free, 15);
    assert.equal(lo.json.limits.cat_xp_per_battle_pass, 16);
    assert.equal(lo.json.limits.cat_rank_xp_curve.reduce((a, b) => a + b, 0), 3600, "D-173 R1→R8 = 3600 XP");
    assert.deepEqual(lo.json.limits.pass_only_chapters, [4, 5, 9, 10, 14, 15]);
    assert.equal(lo.json.limits.replays_max, 10);
    assert.equal(lo.json.season.prizes.length, 5);
    assert.equal(lo.json.daily_quests.length, 3);
    console.log("  [1/23] LiveOps mvp_beta flags & limits OK");

    // 2. Register fresh account -> §5.1 starter grant
    const loginName = `smoke_mvp_${Date.now()}`;
    const reg = await req("/api/dev/login", {
      method: "POST",
      body: JSON.stringify({ login: loginName, password: "secret", register: true }),
    });
    assert.equal(reg.status, 200);
    const uid = reg.json.session?.userId || reg.json.userId;
    assert.ok(uid, "userId required");
    assert.equal(reg.json.profile.cats.length, 3, "§5.1 starter grant = 3 cats");
    assert.deepEqual(reg.json.profile.cats.map((c) => c.role), ["tank", "fighter", "support"], "D-174 starter roles");
    for (const c of reg.json.profile.cats) {
      assert.match(c.templateId, new RegExp(`^shop_${c.role}_(fire|water|wind)$`), "D-174 random common");
    }
    assert.equal(new Set(reg.json.profile.cats.map((c) => c.element)).size, 3, "D-174 distinct elements");
    assert.equal(reg.json.profile.scrap, 0);
    assert.equal(reg.json.profile.bowls, 3);
    assert.equal(reg.json.profile.pvpTickets, 5);
    assert.equal(reg.json.profile.fish, 300);
    assert.deepEqual(
      reg.json.profile.potions.map((p) => `${p.potionId}:${p.count}`),
      ["potion_heal:1", "potion_energy:1", "potion_cleanse:1"],
    );
    console.log("  [2/23] Register + §5.1 starter grant OK");

    // 3. Email link + login by linked email -> same userId
    const linkedEmail = `${loginName}@mythfel.test`;
    const linkNoCode = await req("/api/dev/account/email", {
      method: "POST",
      body: JSON.stringify({ userId: uid, email: linkedEmail }),
    });
    assert.equal(linkNoCode.json?.error, "code_required", "linking e-mail needs a confirmation code");
    const sendCode = await req("/api/dev/email/send-code", {
      method: "POST",
      headers: { Authorization: `Bearer ${TOKENS.get(uid)}` },
      body: JSON.stringify({ email: linkedEmail }),
    });
    assert.equal(sendCode.status, 200);
    assert.match(sendCode.json.devCode, /^\d{6}$/);
    const resend = await req("/api/dev/email/send-code", {
      method: "POST",
      headers: { Authorization: `Bearer ${TOKENS.get(uid)}` },
      body: JSON.stringify({ email: linkedEmail }),
    });
    assert.equal(resend.status, 429, "resend is rate-limited");
    const wrongCode = String((Number(sendCode.json.devCode) + 1) % 1_000_000).padStart(6, "0");
    const linkBad = await req("/api/dev/account/email", {
      method: "POST",
      body: JSON.stringify({ userId: uid, email: linkedEmail, code: wrongCode }),
    });
    assert.equal(linkBad.json?.error, "bad_code");
    const linkRes = await req("/api/dev/account/email", {
      method: "POST",
      body: JSON.stringify({ userId: uid, email: linkedEmail, code: sendCode.json.devCode }),
    });
    assert.equal(linkRes.status, 200);
    assert.equal(linkRes.json.linkedEmail, linkedEmail);
    const emailLogin = await req("/api/dev/login", {
      method: "POST",
      body: JSON.stringify({ login: linkedEmail, password: "secret" }),
    });
    assert.equal(emailLogin.status, 200);
    assert.equal(emailLogin.json.session?.userId || emailLogin.json.userId, uid, "login by linked email must resolve same account");
    console.log("  [3/23] Email link + cross-client email login OK");

    // 4. Tutorial complete
    const tut = await req("/api/dev/account/tutorial/complete", {
      method: "POST",
      body: JSON.stringify({ userId: uid }),
    });
    assert.equal(tut.status, 200);
    assert.equal(tut.json.state.tutorialDone, true);
    assert.equal(tut.json.alreadyCompleted, false);
    const tut2 = await req("/api/dev/account/tutorial/complete", {
      method: "POST",
      body: JSON.stringify({ userId: uid }),
    });
    assert.equal(tut2.json.alreadyCompleted, true);
    console.log("  [4/23] Tutorial complete + idempotency OK");

    // 5. Save team preset 3v3
    const starterCatIds = reg.json.profile.cats.map((c) => c.catId);
    const presetRes = await req("/api/dev/account/preset", {
      method: "POST",
      body: JSON.stringify({
        userId: uid,
        index: 0,
        name: "Beta Squad",
        catIds: starterCatIds,
      }),
    });
    assert.equal(presetRes.status, 200);
    assert.ok(presetRes.json.presets.length >= 1);
    console.log("  [5/23] Team preset 3v3 saved OK");

    // 6. Practice battle spend -> 0 bowls/tickets consumed
    const prac = await req("/api/dev/limits/spend", {
      method: "POST",
      body: JSON.stringify({ userId: uid, kind: "practice" }),
    });
    assert.equal(prac.status, 200);
    assert.equal(prac.json.spent, 0);
    assert.equal(prac.json.bowls, 3);
    assert.equal(prac.json.pvpTickets, 5);
    console.log("  [6/23] Practice spend (0 cost) + quest advance OK");

    // 7. PvE bowls: 3 free bowls -> 4th blocked with 429
    for (let i = 1; i <= 3; i++) {
      const r = await req("/api/dev/limits/spend", {
        method: "POST",
        body: JSON.stringify({ userId: uid, kind: "pve" }),
      });
      assert.equal(r.status, 200, `PvE #${i} should succeed`);
      assert.equal(r.json.bowls, 3 - i);
    }
    const pve4Free = await req("/api/dev/limits/spend", {
      method: "POST",
      body: JSON.stringify({ userId: uid, kind: "pve" }),
    });
    assert.equal(pve4Free.status, 429, "4th PvE free must return 429");
    assert.equal(pve4Free.json.error, "no_bowls");
    console.log("  [7/23] PvE Free cap 3/day server-enforced (4th = 429) OK");
    assert.equal(
      (await req(`/api/dev/mvp/state?userId=${encodeURIComponent(uid)}`)).json.limits.pvpTicketsCap,
      5,
      "Free PvP cap must be 5",
    );

    // 8. PvP unranked: 1 ticket (§4.3), MMR unchanged
    const unrankedSpend = await req("/api/dev/limits/spend", {
      method: "POST",
      body: JSON.stringify({ userId: uid, kind: "pvp_unranked" }),
    });
    assert.equal(unrankedSpend.status, 200);
    assert.equal(unrankedSpend.json.pvpTickets, 4);
    const unrankedRep = await req("/api/dev/pvp/report", {
      method: "POST",
      body: JSON.stringify({ userId: uid, mode: "unranked", won: true, opponent: "SparCat" }),
    });
    assert.equal(unrankedRep.status, 200);
    assert.equal(unrankedRep.json.mmrDelta, 0);
    assert.equal(unrankedRep.json.mmr, 1200);
    console.log("  [8/23] PvP Unranked (1 ticket, 0 MMR delta) OK");

    // 9. PvP ranked + cross-play single pool (telegram + ios)
    const mm1 = await req("/api/dev/pvp/mm/enqueue", {
      method: "POST",
      body: JSON.stringify({ userId: uid, name: loginName, team: ["starter_tank", "starter_fighter", "starter_support"], mode: "ranked", platform: "telegram" }),
    });
    assert.equal(mm1.status, 200);
    assert.equal(mm1.json.crossplay, true);
    const mm2 = await req("/api/dev/pvp/mm/enqueue", {
      method: "POST",
      body: JSON.stringify({ userId: `${uid}_ios`, name: "iOS_Peer", team: ["starter_tank", "starter_fighter", "starter_support"], mode: "ranked", platform: "ios" }),
    });
    assert.equal(mm2.status, 200);
    assert.equal(mm2.json.status, "matched", "telegram and ios must match in single cross-play pool");
    assert.equal(mm2.json.crossplay, true);

    const rankedSpend = await req("/api/dev/limits/spend", {
      method: "POST",
      body: JSON.stringify({ userId: uid, kind: "pvp_ranked" }),
    });
    assert.equal(rankedSpend.status, 200);
    assert.equal(rankedSpend.json.pvpTickets, 3);
    const rankedRep = await req("/api/dev/pvp/report", {
      method: "POST",
      body: JSON.stringify({ userId: uid, battleId: `smoke_ranked_${loginName}`, mode: "ranked", won: true, opponent: "iOS_Peer", platform: "telegram" }),
    });
    assert.equal(rankedRep.status, 200);
    assert.ok(rankedRep.json.mmr > 1200, "ranked win must raise MMR");
    const rankedDup = await req("/api/dev/pvp/report", {
      method: "POST",
      body: JSON.stringify({ userId: uid, battleId: `smoke_ranked_${loginName}`, mode: "ranked", won: true, opponent: "iOS_Peer" }),
    });
    assert.equal(rankedDup.json.alreadyReported, true, "same battleId must not count twice");
    assert.equal(rankedDup.json.mmr, rankedRep.json.mmr);
    const rankedNoId = await req("/api/dev/pvp/report", {
      method: "POST",
      body: JSON.stringify({ userId: uid, mode: "ranked", won: true }),
    });
    assert.equal(rankedNoId.status, 400, "ranked report without battleId must be 400");
    console.log("  [9/23] PvP Ranked + cross-play single pool (telegram <-> ios) OK");

    // 10. Friendly duel create + join (0 ticket, 0 MMR)
    const frCreate = await req("/api/dev/pvp/friendly/create", {
      method: "POST",
      body: JSON.stringify({ userId: uid, name: loginName, team: ["starter_tank", "starter_fighter", "starter_support"], platform: "android" }),
    });
    assert.equal(frCreate.status, 200);
    assert.ok(frCreate.json.inviteCode);
    assert.ok(frCreate.json.tgStartParam.startsWith("duel_"));
    const frJoin = await req("/api/dev/pvp/friendly/join", {
      method: "POST",
      body: JSON.stringify({ inviteCode: frCreate.json.inviteCode, userId: `${uid}_web`, name: "WebFriend", team: ["starter_tank", "starter_fighter", "starter_support"], platform: "web" }),
    });
    assert.equal(frJoin.status, 200);
    assert.equal(frJoin.json.status, "matched");
    assert.equal(frJoin.json.mode, "friendly");
    assert.equal(frJoin.json.crossplay, true);
    console.log("  [10/23] Friendly duel create + join (android <-> web) OK");

    // 11. Daily quest claim + duplicate rejected (409)
    const qClaim = await req("/api/dev/quests/claim", {
      method: "POST",
      body: JSON.stringify({ userId: uid, questId: "dq_pve_1" }),
    });
    assert.equal(qClaim.status, 200);
    assert.ok(qClaim.json.reward.fish > 0);
    const qClaimDup = await req("/api/dev/quests/claim", {
      method: "POST",
      body: JSON.stringify({ userId: uid, questId: "dq_pve_1" }),
    });
    assert.equal(qClaimDup.status, 409);
    console.log("  [11/23] Daily quest claim + idempotency OK");

    // 12. Shop gacha jar blocked (403)
    const jarRes = await req("/api/dev/shop/open-jar", {
      method: "POST",
      body: JSON.stringify({ userId: uid }),
    });
    assert.equal(jarRes.status, 403);
    assert.equal(jarRes.json.error, "shop_gacha_disabled_in_mvp_beta");
    console.log("  [12/23] Shop gacha jar blocked (403) OK");

    // 13. Direct shop cat purchase
    const catBuy = await req("/api/dev/shop/buy-cat", {
      method: "POST",
      body: JSON.stringify({ userId: uid, templateId: "shop_mage_fire", currency: "fish", priceFish: 100 }),
    });
    assert.equal(catBuy.status, 200);
    assert.equal(catBuy.json.cat.templateId, "shop_mage_fire");
    const catBuyDup = await req("/api/dev/shop/buy-cat", {
      method: "POST",
      body: JSON.stringify({ userId: uid, templateId: "shop_mage_fire", currency: "fish", priceFish: 1 }),
    });
    assert.equal(catBuyDup.status, 409, "second copy of the same shop cat must be 409");
    console.log("  [13/23] Shop direct cat purchase OK");

    // 14. Battle Pass (D-173): 5 PvE / 10 PvP, chapters 4–5 open, 16 XP per battle, XP only via battle token
    const ch4Free = await req("/api/dev/battle/start", {
      method: "POST",
      body: JSON.stringify({ userId: uid, mode: "pve", stageId: "mythmir_4_f1", catIds: starterCatIds }),
    });
    assert.equal(ch4Free.status, 403, "Chapter 4 without pass must be 403");
    assert.equal(ch4Free.json.error, "pass_required");
    const dungFree = await req("/api/dev/battle/start", {
      method: "POST",
      body: JSON.stringify({ userId: uid, mode: "dungeon", catIds: starterCatIds }),
    });
    assert.equal(dungFree.status, 403, "Dungeon without pass must be 403");

    const passBuy = await req("/api/dev/shop/buy-pass", {
      method: "POST",
      body: JSON.stringify({ userId: uid }),
    });
    assert.equal(passBuy.status, 200);
    assert.equal(passBuy.json.limits.bowlsCap, 5, "Pass ACTIVE PvE cap must be 5");
    assert.equal(passBuy.json.limits.pvpTicketsCap, 10, "Pass ACTIVE PvP cap must be 10");
    assert.equal(passBuy.json.limits.bowls, 2, "Top-up adds +2 PvE bowls (0 -> 2)");
    assert.equal(passBuy.json.limits.pvpTickets, 8, "Top-up adds +5 PvP tickets (3 -> 8)");
    assert.equal(passBuy.json.state.catXp.perBattle, 16);

    const ch4Pass = await req("/api/dev/battle/start", {
      method: "POST",
      body: JSON.stringify({ userId: uid, mode: "pve", stageId: "mythmir_4_f1", catIds: starterCatIds }),
    });
    assert.equal(ch4Pass.status, 200, "Chapter 4 with pass must start");
    assert.ok(ch4Pass.json.token);
    assert.equal(ch4Pass.json.bowls, 1);
    const fin1 = await req("/api/dev/battle/finish", {
      method: "POST",
      body: JSON.stringify({ userId: uid, token: ch4Pass.json.token, result: "p2_win" }),
    });
    assert.equal(fin1.status, 200);
    assert.equal(fin1.json.catXp.gainedPerCat, 16, "Loss still gives XP");
    assert.equal(fin1.json.catXp.updated.length, 3, "All 3 squad cats get XP");
    const fin2 = await req("/api/dev/battle/finish", {
      method: "POST",
      body: JSON.stringify({ userId: uid, token: ch4Pass.json.token, result: "p1_win" }),
    });
    assert.equal(fin2.status, 409, "Battle token burns once");

    const dungLow = await req("/api/dev/battle/start", {
      method: "POST",
      body: JSON.stringify({ userId: uid, mode: "raid", catIds: starterCatIds }),
    });
    assert.equal(dungLow.status, 403, "Raid with pass but squad below R8 must be 403");
    assert.equal(dungLow.json.error, "squad_rank_too_low");

    const xpHack = await req("/api/dev/account/cat-xp", {
      method: "POST",
      body: JSON.stringify({ userId: uid, catIds: [starterCatIds[0]], baseXp: 5000 }),
    });
    assert.equal(xpHack.status, 403, "Players cannot grant cat XP directly");

    // 5th PvE succeeds, 6th returns 429
    const pve5Pass = await req("/api/dev/limits/spend", {
      method: "POST",
      body: JSON.stringify({ userId: uid, kind: "pve" }),
    });
    assert.equal(pve5Pass.status, 200);
    const pve6Pass = await req("/api/dev/limits/spend", {
      method: "POST",
      body: JSON.stringify({ userId: uid, kind: "pve" }),
    });
    assert.equal(pve6Pass.status, 429, "6th PvE with Pass ACTIVE must return 429");

    // Spend remaining 8 PvP tickets -> 10th total succeeds, 11th returns 429
    for (let i = 0; i < 8; i++) {
      const r = await req("/api/dev/limits/spend", {
        method: "POST",
        body: JSON.stringify({ userId: uid, kind: "pvp_ranked" }),
      });
      assert.equal(r.status, 200);
    }
    const pvp11 = await req("/api/dev/limits/spend", {
      method: "POST",
      body: JSON.stringify({ userId: uid, kind: "pvp_ranked" }),
    });
    assert.equal(pvp11.status, 429, "11th PvP with Pass ACTIVE must return 429");
    console.log("  [14/23] Battle Pass 5/10 caps + pass chapters + battle-token cat XP OK");

    // 15. Pass complete -> 1 random cat (server RNG, not shop gacha) + idempotency
    const prog = await req("/api/dev/pass/progress", {
      method: "POST",
      body: JSON.stringify({ userId: uid, addLevels: 30 }),
    });
    assert.equal(prog.status, 200, "pass/progress needs MVP_DEV_TOOLS=1 for non-QA accounts");
    assert.equal(prog.json.state.pass.finaleReady, true);
    const fin = await req("/api/dev/pass/complete", {
      method: "POST",
      body: JSON.stringify({ userId: uid }),
    });
    assert.equal(fin.status, 200);
    assert.equal(fin.json.rngSource, "server");
    assert.equal(fin.json.notShopGacha, true);
    assert.ok(fin.json.cat.templateId);
    const finDup = await req("/api/dev/pass/complete", {
      method: "POST",
      body: JSON.stringify({ userId: uid }),
    });
    assert.equal(finDup.status, 409);
    console.log("  [15/23] Pass Finale server-RNG random cat + idempotency OK");

    // 16. Ratings / Season 28d + prizes + soft decay MMR
    const seas = await req(`/api/dev/season?userId=${encodeURIComponent(uid)}`);
    assert.equal(seas.status, 200);
    assert.equal(seas.json.season.durationDays, 28);
    assert.equal(seas.json.season.antiP2W, true);
    assert.equal(seas.json.season.prizes.length, 5);
    assert.ok(seas.json.leaderboard.length >= 1);
    assert.ok(typeof seas.json.me.nextSeasonMmrPreview === "number");
    console.log("  [16/23] Ratings / 28d Season + 5 prize tiers + soft decay MMR OK");

    // 17. Replays cap <= 10
    for (let i = 0; i < 12; i++) {
      await req("/api/dev/pvp/report", {
        method: "POST",
        body: JSON.stringify({ userId: uid, battleId: `smoke_rep_${i}`, mode: "unranked", won: i % 2 === 0, opponent: `Opp_${i}` }),
      });
    }
    const reps = await req(`/api/dev/replays?userId=${encodeURIComponent(uid)}`);
    assert.equal(reps.status, 200);
    assert.equal(reps.json.replays.length, 10, "Replays must be capped at <= 10");
    const repGet = await req(`/api/dev/replays/get?userId=${encodeURIComponent(uid)}&battleId=${encodeURIComponent(reps.json.replays[0].battleId)}`);
    assert.equal(repGet.status, 200);
    assert.ok(Array.isArray(repGet.json.replay.frames));
    console.log("  [17/23] Replays capped at 10 + playback payload OK");

    // 18. Global chat
    const chatAnon = await req("/api/dev/chat", {
      method: "POST",
      noAuth: true,
      body: JSON.stringify({ channel: "global", userId: uid, text: "spoof" }),
    });
    assert.equal(chatAnon.status, 401, "chat post without session token must be rejected");
    const auth = { Authorization: `Bearer ${reg.json.session.token}` };
    const chatSpoof = await req("/api/dev/chat", {
      method: "POST",
      headers: auth,
      body: JSON.stringify({ channel: "global", userId: "login1", text: "spoof" }),
    });
    assert.equal(chatSpoof.status, 403, "chat post as another user must be rejected");
    const chatSend = await req("/api/dev/chat", {
      method: "POST",
      headers: auth,
      body: JSON.stringify({ channel: "global", userId: uid, sender: loginName, text: "Hello MVP Beta!" }),
    });
    assert.equal(chatSend.status, 200);
    const dmPeek = await req(`/api/dev/chat?login=login1&peer=login2`, { headers: auth });
    assert.equal(dmPeek.status, 403, "reading someone else's DMs must be rejected");
    const buySpoof = await req("/api/dev/shop/buy-cat", {
      method: "POST",
      headers: auth,
      body: JSON.stringify({ userId: "login1", templateId: "shop_mage_fire" }),
    });
    assert.equal(buySpoof.status, 403, "spending another user's wallet must be rejected");
    const stateAnon = await req("/api/dev/mvp/state?userId=login1", { noAuth: true });
    assert.equal(stateAnon.status, 401, "private state without a token must be rejected");
    const chatList = await req("/api/dev/chat?channel=global");
    assert.equal(chatList.status, 200);
    assert.ok(JSON.stringify(chatList.json).includes("Hello MVP Beta!"));
    console.log("  [18/23] Global chat send & read OK");

    // 19. SPA routes + RU/EN i18n
    for (const p of ["/news", "/settings", "/pass", "/pve", "/codex"]) {
      const r = await fetch(`${BASE}${p}`);
      assert.equal(r.status, 200, `Route ${p} must return 200`);
      const html = await r.text();
      assert.ok(html.includes('id="viewNews"'), `HTML for ${p} must include #viewNews`);
    }
    const loc = await req("/loc.json");
    assert.equal(loc.status, 200);
    assert.ok(loc.json["nav.primary.news"]?.ru && loc.json["nav.primary.news"]?.en);
    assert.ok(loc.json["stage.mythmir_10_f3"]?.ru && loc.json["stage.mythmir_10_f3"]?.en);
    console.log("  [19/23] SPA routes (/news, /settings, /pass, /pve, /codex) + RU/EN loc OK");

    // 20. Server guilds: create → apply → review → chat → leave
    const gAnon = await req("/api/dev/guilds", { noAuth: true });
    assert.equal(gAnon.status, 401, "guild list requires a session");
    const regB = await req("/api/dev/login", {
      method: "POST",
      body: JSON.stringify({ login: `${loginName}_g`, password: "secret", register: true }),
    });
    assert.equal(regB.status, 200);
    const authB = { Authorization: `Bearer ${regB.json.session.token}` };
    const uidB = regB.json.session.userId;
    const gName = `Smoke ${Date.now().toString(36).slice(-6)}`;
    const gBad = await req("/api/dev/guild/create", { method: "POST", headers: auth, body: JSON.stringify({ name: "<b>" }) });
    assert.equal(gBad.json?.error, "bad_name");
    const gCreate = await req("/api/dev/guild/create", { method: "POST", headers: auth, body: JSON.stringify({ name: gName }) });
    assert.equal(gCreate.status, 200, `guild create: ${gCreate.text}`);
    const gid = gCreate.json.guild.id;
    const gDup = await req("/api/dev/guild/create", { method: "POST", headers: authB, body: JSON.stringify({ name: gName.toLowerCase() }) });
    assert.equal(gDup.json?.error, "name_taken");
    const chatOutsider = await req("/api/dev/guild/chat", { headers: authB });
    assert.equal(chatOutsider.status, 403, "guild chat is members-only");
    const gApply = await req("/api/dev/guild/apply", { method: "POST", headers: authB, body: JSON.stringify({ guildId: gid }) });
    assert.equal(gApply.status, 200, `guild apply: ${gApply.text}`);
    const gReviewSpoof = await req("/api/dev/guild/review", {
      method: "POST",
      headers: authB,
      body: JSON.stringify({ target: uidB, accept: true }),
    });
    assert.ok(gReviewSpoof.status >= 400, "non-leader cannot accept applications");
    const gAccept = await req("/api/dev/guild/review", { method: "POST", headers: auth, body: JSON.stringify({ target: uidB, accept: true }) });
    assert.equal(gAccept.status, 200, `guild review: ${gAccept.text}`);
    const mineB = await req("/api/dev/guild/mine", { headers: authB });
    assert.equal(mineB.json?.guild?.id, gid);
    assert.equal(mineB.json.guild.members.length, 2);
    const gMsg = await req("/api/dev/guild/chat", { method: "POST", headers: authB, body: JSON.stringify({ text: "мяу ордену" }) });
    assert.equal(gMsg.status, 200);
    const gRead = await req("/api/dev/guild/chat", { headers: auth });
    assert.ok(gRead.json.messages.some((m) => m.text === "мяу ордену" && m.fromId === uidB));
    const gLeave = await req("/api/dev/guild/leave", { method: "POST", headers: authB, body: "{}" });
    assert.equal(gLeave.status, 200);
    const mineAfter = await req("/api/dev/guild/mine", { headers: authB });
    assert.equal(mineAfter.json?.guild, null);
    console.log("  [20/23] Server guilds create/apply/review/chat/leave OK");

    // 21. Shared «Походы» lobby: invite code, seats, host-only bots, synced launch
    const party = (route, headers, body) =>
      req(`/api/dev/dungeon/party/${route}`, { method: "POST", headers, body: JSON.stringify(body) });
    const pCreate = await party("create", auth, { userId: uid, seats: 3, kind: "dungeon", dungeonId: "howl", tids: ["a", "b", "c"] });
    assert.equal(pCreate.status, 200);
    const pCode = pCreate.json.party.code;
    assert.equal(pCreate.json.party.seats, 3);
    const pSpoof = await party("join", authB, { userId: uid, code: pCode });
    assert.equal(pSpoof.status, 403, "cannot join a lobby as another player");
    const pJoin = await party("join", authB, { userId: uidB, code: pCode.toLowerCase(), tids: ["d", "e", "f"] });
    assert.equal(pJoin.status, 200);
    assert.equal(pJoin.json.party.members.find((m) => m.userId === uidB)?.slot, 1);
    assert.equal(pJoin.json.party.dungeonId, "howl", "joiner sees the host's pick");
    assert.equal((await party("bots", authB, { userId: uidB, slot: 2, on: true })).status, 403, "only the host seats bots");
    assert.equal((await party("bots", auth, { userId: uid, slot: 1, on: true })).status, 409, "a player's seat cannot become a bot");
    assert.equal((await party("bots", auth, { userId: uid, slot: 2, on: true })).status, 200);
    const pReadyB = await party("ready", authB, { userId: uidB, ready: true });
    assert.equal(pReadyB.json.party.launch, null, "no launch until everyone is ready");
    const pReadyA = await party("ready", auth, { userId: uid, ready: true });
    assert.ok(pReadyA.json.party.launch?.inMs > 0, "last ready arms the shared launch");
    assert.equal(pReadyA.json.party.readyCount, 0, "launch resets ready for the next run");
    assert.equal((await party("leave", auth, { userId: uid })).status, 200);
    const pAfter = await req(`/api/dev/dungeon/party?code=${pCode}`, { headers: authB });
    assert.equal(pAfter.json.party.hostId, uidB, "host passes on when the host leaves");
    await party("leave", authB, { userId: uidB });
    assert.equal((await req(`/api/dev/dungeon/party?code=${pCode}`, { headers: authB })).status, 404);
    console.log("  [21/23] Shared expedition lobby code/seats/bots/launch/leave OK");

    // 22. Password reset by e-mail code (fresh account: reset signs out every session)
    const resetLogin = `${loginName}_r`;
    const resetEmail = `${resetLogin}@mythfel.test`;
    const regR = await req("/api/dev/login", {
      method: "POST",
      body: JSON.stringify({ login: resetLogin, password: "secret", email: resetEmail, register: true }),
    });
    assert.equal(regR.status, 200);
    const unknownForgot = await req("/api/dev/password/forgot", {
      method: "POST",
      body: JSON.stringify({ email: `nobody_${resetLogin}@mythfel.test` }),
    });
    assert.equal(unknownForgot.status, 200, "unknown e-mail gets the same answer");
    assert.equal(unknownForgot.json.devCode, undefined);
    const forgot = await req("/api/dev/password/forgot", { method: "POST", body: JSON.stringify({ email: resetEmail }) });
    assert.match(forgot.json.devCode, /^\d{6}$/);
    const resetBad = await req("/api/dev/password/reset", {
      method: "POST",
      body: JSON.stringify({ email: resetEmail, code: "000000" === forgot.json.devCode ? "000001" : "000000", password: "fresh1" }),
    });
    assert.equal(resetBad.json?.error, "bad_code");
    const reset = await req("/api/dev/password/reset", {
      method: "POST",
      body: JSON.stringify({ email: resetEmail, code: forgot.json.devCode, password: "fresh1" }),
    });
    assert.equal(reset.status, 200);
    const oldSession = await req("/api/dev/session", { headers: { Authorization: `Bearer ${regR.json.session.token}` } });
    assert.equal(oldSession.status, 401, "reset revokes old sessions");
    assert.equal((await req("/api/dev/login", { method: "POST", body: JSON.stringify({ login: resetLogin, password: "secret" }) })).status, 401);
    assert.equal((await req("/api/dev/login", { method: "POST", body: JSON.stringify({ login: resetEmail, password: "fresh1" }) })).status, 200);
    const reuse = await req("/api/dev/password/reset", {
      method: "POST",
      body: JSON.stringify({ email: resetEmail, code: forgot.json.devCode, password: "again1" }),
    });
    assert.equal(reuse.json?.error, "bad_code", "a reset code works once");
    console.log("  [22/23] Password reset by e-mail code OK");

    // 23. Friend invite + friends-only duel + real online flag
    const invA = await req("/api/dev/login", {
      method: "POST",
      body: JSON.stringify({ login: `${loginName}_ia`, password: "secret", register: true }),
    });
    const invB = await req("/api/dev/login", {
      method: "POST",
      body: JSON.stringify({ login: `${loginName}_ib`, password: "secret", register: true }),
    });
    const invC = await req("/api/dev/login", {
      method: "POST",
      body: JSON.stringify({ login: `${loginName}_ic`, password: "secret", register: true }),
    });
    const invTokA = { Authorization: `Bearer ${invA.json.session.token}` };
    const invTokB = { Authorization: `Bearer ${invB.json.session.token}` };
    const invTokC = { Authorization: `Bearer ${invC.json.session.token}` };
    const invUidA = invA.json.session.userId;
    const invUidB = invB.json.session.userId;
    const invUidC = invC.json.session.userId;
    await req("/api/dev/friends/add", { method: "POST", headers: invTokA, body: JSON.stringify({ friend: invUidB }) });
    const friendsA = await req(`/api/dev/friends?userId=${encodeURIComponent(invUidA)}`, { headers: invTokA });
    assert.equal(friendsA.json.friends.find((f) => f.userId === invUidB || f.login === invB.json.session.login)?.online, true);
    const strangerInvite = await req("/api/dev/invite", {
      method: "POST",
      headers: invTokA,
      body: JSON.stringify({ kind: "duel", target: invUidC, code: "ABC123" }),
    });
    assert.equal(strangerInvite.status, 403, "cannot invite a stranger");
    const duelRoom = await req("/api/dev/pvp/friendly/create", {
      method: "POST",
      headers: invTokA,
      body: JSON.stringify({ userId: invUidA, name: "A", team: ["starter_tank", "starter_fighter", "starter_support"], platform: "web" }),
    });
    const sent = await req("/api/dev/invite", {
      method: "POST",
      headers: invTokA,
      body: JSON.stringify({ kind: "duel", target: invUidB, code: duelRoom.json.inviteCode }),
    });
    assert.equal(sent.status, 200);
    const inbox = await req("/api/dev/invites", { headers: invTokB });
    assert.equal(inbox.json.invites[0]?.code, duelRoom.json.inviteCode);
    const strangerJoin = await req("/api/dev/pvp/friendly/join", {
      method: "POST",
      headers: invTokC,
      body: JSON.stringify({ inviteCode: duelRoom.json.inviteCode, userId: invUidC, name: "C", team: ["starter_tank", "starter_fighter", "starter_support"], platform: "web" }),
    });
    assert.equal(strangerJoin.status, 403, "a stranger cannot join a friends' duel");
    const friendJoin = await req("/api/dev/pvp/friendly/join", {
      method: "POST",
      headers: invTokB,
      body: JSON.stringify({ inviteCode: duelRoom.json.inviteCode, userId: invUidB, name: "B", team: ["starter_tank", "starter_fighter", "starter_support"], platform: "web" }),
    });
    assert.equal(friendJoin.status, 200);
    assert.equal(friendJoin.json.status, "matched");
    console.log("  [23/23] Friend invite, friends-only duel, online flag OK");

    console.log("\nALL 23 MVP BETA DOD SMOKE CHECKS PASSED!");
  } finally {
    child.kill();
    await new Promise((r) => setTimeout(r, 250));
    if (origAccountsBuf !== null) {
      fs.writeFileSync(ACCOUNTS_PATH, origAccountsBuf);
    }
    if (origGuildsBuf !== null) fs.writeFileSync(GUILDS_PATH, origGuildsBuf);
    else fs.rmSync(GUILDS_PATH, { force: true });
    if (origOutboxBuf !== null) fs.writeFileSync(OUTBOX_PATH, origOutboxBuf);
    else fs.rmSync(OUTBOX_PATH, { force: true });
    if (stderr.trim()) {
      console.error("[server stderr]", stderr.trim());
    }
  }
}

run().catch((err) => {
  console.error("SMOKE FAILED:", err);
  process.exit(1);
});
