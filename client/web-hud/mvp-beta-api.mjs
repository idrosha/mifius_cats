/**
 * Server-authoritative MVP Beta API (D-066 / FULL-SPEC §1.1, §5, §8.3).
 * Handles:
 *  - Server-side daily limits (Free 3 PvE / 5 PvP · Pass ACTIVE 5 / 10; D-173)
 *  - Battle start/finish: chapter + dungeon/raid gates, energy spend, one-time cat XP token (D-173)
 *  - Shop: direct cat purchase + Battle Pass activation; blocks shop gacha_jar (403)
 *  - Battle Pass progress + completion -> 1 random cat via server RNG (crypto.randomInt)
 *  - Daily quests (UTC daily reset, separate from bowls/tickets)
 *  - Cat Rank XP (R1–R8 cap, 3600 XP; 15 per battle free · 16 with Pass; no account-level XP track)
 *  - Email linking for cross-client sync (TG / Web / Android / iOS)
 *  - 28-day Season leaderboard + prize tiers + soft MMR decay (anti-P2W)
 *  - Replays list & fetch capped at ≤10 per user
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  SHOP_COMMON_COMBAT,
  buildMvpStarterProfile,
  ensureMvpFields,
  findAccountByEmail,
  accountForRequest,
  getAccountById,
  listAllAccounts,
  saveAccountsStore,
} from "./accounts-dev-api.mjs";
import { consumeEmailCode } from "./email-dev-api.mjs";

const QA_LOGINS = ["login1", "login2", "login3", "login4"];
/** Letters, digits, space, `_ . -`; no markup. */
const NICK_RE = /^[\p{L}\p{N}_. -]{3,20}$/u;
const RESERVED_NICKS = new Set(["хранитель", "keeper", "admin", "system"]);
/** Must match SETTINGS_AVATARS length in public/app.js. */
const AVATAR_COUNT = 6;
function isQaLogin(login) {
  return QA_LOGINS.includes(String(login || ""));
}

const MAX_CAT_RANK = 8;
/** D-173: XP from rank N to N+1 (R1→R8 = 3600). */
const CAT_RANK_XP_CURVE = [300, 400, 450, 500, 550, 650, 750];
const CAT_XP_PER_BATTLE_FREE = 15;
const CAT_XP_PER_BATTLE_PASS = 16;
const PASS_ONLY_CHAPTERS = [4, 5, 9, 10, 14, 15];
const POHODY_MIN_RANK = 8;
const BATTLE_TOKEN_TTL_MS = 6 * 60 * 60 * 1000;
const BATTLE_TOKENS_MAX = 20;
const PASS_MAX_LEVEL = 30;
const PASS_XP_PER_LEVEL = 1000;
const REPLAYS_MAX = 10;
const PASS_DURATION_MS = 28 * 24 * 60 * 60 * 1000;

/** Direct cat prices (D-089: commons 100 gold). Server-side only; the client price is ignored. */
const DIRECT_CAT_PRICE_FISH = 100;
const DIRECT_CAT_PRICE_YARN = 100;
/** Origin shop SKUs. Price and grant are server-side; the client price is ignored. */
const SHOP_SKU = {
  breed_token: { currency: "yarn", price: 1000, mat: "breed_token", qty: 1 },
  fish_pack_m: { currency: "yarn", price: 1000, fish: 2000 },
  potion_heal_pack: { currency: "fish", price: 100, mat: "potion_heal", qty: 10 },
  potion_cleanse_pack: { currency: "fish", price: 100, mat: "potion_cleanse", qty: 10 },
  potion_energy_pack: { currency: "fish", price: 100, mat: "potion_energy", qty: 10 },
  key_dungeon_pack: { currency: "fish", price: 200, mat: "key_dungeon", qty: 3 },
  key_raid_pack: { currency: "fish", price: 400, mat: "key_raid", qty: 3 },
  rune_shard_pack: { currency: "fish", price: 250, mat: "rune_shard", qty: 3 },
  pack_breed_rune_knot: { currency: "fish", price: 300, mat: "breed_rune_knot", qty: 1 },
  pack_breed_rune_bond: { currency: "fish", price: 500, mat: "breed_rune_bond", qty: 1 },
};
const REPORTED_BATTLES_MAX = 200;
const PASS_PRICE_YARN = 0; // Beta / IAP sandbox ack (no store SDK in SSOT)
const FREE_BATTLE_REWARDS_PER_DAY = 5;
/** QA / CI shortcut endpoints (pass levels) for non-QA accounts. Off on real servers. */
const DEV_TOOLS = process.env.MVP_DEV_TOOLS === "1";

function readBody(req) {
  return new Promise(async (resolve) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const raw = Buffer.concat(chunks).toString("utf8");
    if (!raw) return resolve({});
    try {
      resolve(JSON.parse(raw));
    } catch {
      resolve({});
    }
  });
}

function utcDay(now = Date.now()) {
  return new Date(now).toISOString().slice(0, 10);
}

function loadLiveOps(repoRoot) {
  try {
    const p = path.join(repoRoot, "liveops", "config", "v1", "liveops.json");
    const doc = JSON.parse(fs.readFileSync(p, "utf8"));
    if (process.env.MVP_BETA === "0") {
      doc.feature_flags = { ...(doc.feature_flags || {}), mvp_beta: false };
    } else if (process.env.MVP_BETA === "1") {
      doc.feature_flags = { ...(doc.feature_flags || {}), mvp_beta: true };
    }
    return doc;
  } catch {
    return {
      limits: {
        pve_per_day_free: 3,
        pvp_per_day_free: 5,
        pve_per_day_pass_mvp: 5,
        pvp_per_day_pass_mvp: 10,
        ads_enabled: false,
        shop_gacha_enabled: false,
        replays_max: 10,
      },
      season: { id: "mvp_beta_s1", duration_days: 28, soft_decay_factor: 0.25, mmr_baseline: 1200, prizes: [] },
      daily_quests: [],
      feature_flags: { mvp_beta: process.env.MVP_BETA !== "0" },
    };
  }
}

function isPassActive(profile, now = Date.now()) {
  return Number(profile?.passActiveUntil || 0) > now;
}

function capsFor(profile, liveOps, now = Date.now()) {
  const lim = liveOps?.limits || {};
  const mvp = !!liveOps?.feature_flags?.mvp_beta;
  const active = isPassActive(profile, now);
  const pveFree = Number.isFinite(lim.pve_per_day_free) ? lim.pve_per_day_free : 3;
  const pvpFree = Number.isFinite(lim.pvp_per_day_free) ? lim.pvp_per_day_free : 5;
  if (!active) return { pve: pveFree, pvp: pvpFree };
  if (mvp) {
    return {
      pve: Number.isFinite(lim.pve_per_day_pass_mvp) ? lim.pve_per_day_pass_mvp : 5,
      pvp: Number.isFinite(lim.pvp_per_day_pass_mvp) ? lim.pvp_per_day_pass_mvp : 10,
    };
  }
  const mul = Number(lim.pass_multiplier || 2);
  return { pve: pveFree * mul, pvp: pvpFree * mul };
}

function ensureDailyReset(acc, liveOps, now = Date.now()) {
  ensureMvpFields(acc);
  const p = acc.profile;
  const day = utcDay(now);
  let changed = false;
  if (p.lastRefillUtcDate !== day) {
    const caps = capsFor(p, liveOps, now);
    p.bowls = caps.pve;
    p.pvpTickets = caps.pvp;
    p.lastRefillUtcDate = day;
    changed = true;
  }
  if (p.dailyQuestDay !== day) {
    p.dailyQuestDay = day;
    p.dailyQuests = {};
    changed = true;
  }
  return changed;
}

function getQuestDefs(liveOps) {
  if (Array.isArray(liveOps?.daily_quests) && liveOps.daily_quests.length) {
    return liveOps.daily_quests;
  }
  return [
    {
      quest_id: "dq_pve_1",
      kind: "pve_battle",
      target: 1,
      reward_fish: 50,
      reward_pass_xp: 200,
      title_ru: "Пройти 1 бой в Мифмире (PvE)",
      title_en: "Complete 1 Mythmir PvE battle",
    },
    {
      quest_id: "dq_pvp_1",
      kind: "pvp_battle",
      target: 1,
      reward_fish: 60,
      reward_pass_xp: 250,
      title_ru: "Сыграть 1 бой на Арене (PvP)",
      title_en: "Play 1 Arena PvP battle",
    },
    {
      quest_id: "dq_practice_1",
      kind: "any_battle",
      target: 2,
      reward_fish: 40,
      reward_pass_xp: 150,
      title_ru: "Сыграть 2 любых боя 3v3",
      title_en: "Play any 2 3v3 battles",
    },
  ];
}

function advanceQuests(acc, liveOps, kind, delta = 1) {
  const defs = getQuestDefs(liveOps);
  const p = acc.profile;
  for (const d of defs) {
    if (d.kind !== kind && d.kind !== "any_battle") continue;
    const cur = p.dailyQuests[d.quest_id] || { progress: 0, claimed: false };
    if (cur.claimed) continue;
    cur.progress = Math.min(d.target, (cur.progress || 0) + delta);
    p.dailyQuests[d.quest_id] = cur;
  }
}

function questSnapshots(acc, liveOps) {
  const defs = getQuestDefs(liveOps);
  const p = acc.profile;
  return defs.map((d) => {
    const st = p.dailyQuests[d.quest_id] || { progress: 0, claimed: false };
    return {
      ...d,
      progress: st.progress || 0,
      claimed: !!st.claimed,
      ready: (st.progress || 0) >= d.target && !st.claimed,
    };
  });
}

function awardPassXp(profile, addXp = 0, addLevels = 0) {
  if (addXp > 0) {
    profile.passXp = (profile.passXp || 0) + addXp;
    while (profile.passLevel < PASS_MAX_LEVEL && profile.passXp >= PASS_XP_PER_LEVEL) {
      profile.passXp -= PASS_XP_PER_LEVEL;
      profile.passLevel += 1;
    }
  }
  if (addLevels > 0) {
    profile.passLevel = Math.min(PASS_MAX_LEVEL, (profile.passLevel || 1) + addLevels);
  }
  if (profile.passLevel >= PASS_MAX_LEVEL) {
    profile.passLevel = PASS_MAX_LEVEL;
    profile.passXp = 0;
  }
}

/** Gold the server credits on claim; other pass rewards are inventory items applied by the client. */
function passFishFor(track, day) {
  if (track === "elite" && (day === 10 || day === 20)) return 1500;
  if (track === "free" && day === PASS_MAX_LEVEL) return 3000;
  return 0;
}

function passClaimLedger(p, seasonId) {
  if (!p.passClaimed || p.passClaimed.season !== seasonId) {
    p.passClaimed = { season: seasonId, free: {}, elite: {} };
  }
  if (!p.passClaimed.free) p.passClaimed.free = {};
  if (!p.passClaimed.elite) p.passClaimed.elite = {};
  return p.passClaimed;
}

function passClaimedDays(p, seasonId) {
  const l = p.passClaimed?.season === seasonId ? p.passClaimed : null;
  return {
    free: Object.keys(l?.free || {}).map(Number).sort((a, b) => a - b),
    elite: Object.keys(l?.elite || {}).map(Number).sort((a, b) => a - b),
  };
}

function rankCurve(liveOps) {
  const c = liveOps?.limits?.cat_rank_xp_curve;
  return Array.isArray(c) && c.length && c.every((n) => Number.isFinite(n) && n > 0) ? c : CAT_RANK_XP_CURVE;
}

function catXpPerBattle(profile, liveOps, now = Date.now()) {
  const lim = liveOps?.limits || {};
  if (isPassActive(profile, now)) {
    return Number.isFinite(lim.cat_xp_per_battle_pass) ? lim.cat_xp_per_battle_pass : CAT_XP_PER_BATTLE_PASS;
  }
  return Number.isFinite(lim.cat_xp_per_battle_free) ? lim.cat_xp_per_battle_free : CAT_XP_PER_BATTLE_FREE;
}

function passOnlyChapters(liveOps) {
  const c = liveOps?.limits?.pass_only_chapters;
  return Array.isArray(c) ? c.map(Number) : PASS_ONLY_CHAPTERS;
}

function pohodyMinRank(liveOps) {
  const n = Number(liveOps?.limits?.pohody_min_rank);
  return Number.isFinite(n) && n > 0 ? n : POHODY_MIN_RANK;
}

function catRank(cat) {
  return Math.max(1, Math.min(MAX_CAT_RANK, Number(cat?.level) || 1));
}

/** D-173: only the given squad catIds (max 3, owned) gain XP; rank stops at R8. */
function awardCatsXp(profile, catIds, gained, liveOps) {
  const curve = rankCurve(liveOps);
  const ids = Array.isArray(catIds) ? catIds.map(String).slice(0, 3) : [];
  const add = Math.max(0, Math.round(Number(gained) || 0));
  const updated = [];
  for (const cat of (profile.cats || []).filter((c) => ids.includes(c.catId))) {
    cat.level = catRank(cat);
    if (!Number.isFinite(cat.xp) || cat.xp < 0) cat.xp = 0;
    const before = cat.level;
    cat.xp += add;
    while (cat.level < MAX_CAT_RANK && cat.xp >= (curve[cat.level - 1] ?? Infinity)) {
      cat.xp -= curve[cat.level - 1];
      cat.level += 1;
    }
    if (cat.level >= MAX_CAT_RANK) cat.xp = 0;
    updated.push({
      catId: cat.catId,
      templateId: cat.templateId,
      rank: cat.level,
      xp: cat.xp,
      xpToNext: cat.level >= MAX_CAT_RANK ? 0 : curve[cat.level - 1] || 0,
      rankUp: cat.level - before,
    });
  }
  return { gainedPerCat: add, updated };
}

/** Bowl (pve) or ticket (pvp) −1; friendly/practice are free. Caller saves the store. */
function spendEnergy(acc, liveOps, kind) {
  const p = acc.profile;
  const caps = capsFor(p, liveOps);
  const qa = isQaLogin(acc.login);
  if (kind === "pve") {
    if ((p.bowls || 0) < 1) {
      // QA login1–4: instant refill so tests never hard-stop (D-087).
      if (!qa) return { ok: false, status: 429, body: { error: "no_bowls", bowls: 0, bowlsCap: caps.pve } };
      p.bowls = caps.pve;
    }
    p.bowls -= 1;
    if (qa && p.bowls < 1) p.bowls = caps.pve;
    advanceQuests(acc, liveOps, "pve_battle", 1);
    awardPassXp(p, 150, 0);
    return { ok: true, body: { kind: "pve", spent: 1, bowls: p.bowls, bowlsCap: caps.pve } };
  }
  if (kind === "pvp" || kind === "pvp_ranked" || kind === "pvp_unranked" || kind === "pvp_casual") {
    if ((p.pvpTickets || 0) < 1) {
      if (!qa) return { ok: false, status: 429, body: { error: "no_pvp_tickets", pvpTickets: 0, pvpTicketsCap: caps.pvp } };
      p.pvpTickets = caps.pvp;
    }
    p.pvpTickets -= 1;
    if (qa && p.pvpTickets < 1) p.pvpTickets = caps.pvp;
    advanceQuests(acc, liveOps, "pvp_battle", 1);
    awardPassXp(p, 200, 0);
    return { ok: true, body: { kind: "pvp", spent: 1, pvpTickets: p.pvpTickets, pvpTicketsCap: caps.pvp } };
  }
  if (kind === "pvp_friendly" || kind === "practice") {
    const day = utcDay();
    if (p.freeBattleDay !== day) {
      p.freeBattleDay = day;
      p.freeBattlesRewarded = 0;
    }
    // Free modes cost nothing, so only the first few a day may move quests / pass XP.
    const rewarded = (p.freeBattlesRewarded || 0) < FREE_BATTLE_REWARDS_PER_DAY;
    if (rewarded) {
      p.freeBattlesRewarded = (p.freeBattlesRewarded || 0) + 1;
      advanceQuests(acc, liveOps, kind === "practice" ? "any_battle" : "pvp_battle", 1);
      awardPassXp(p, 100, 0);
    }
    return { ok: true, body: { kind, spent: 0, rewarded, bowls: p.bowls, pvpTickets: p.pvpTickets } };
  }
  return { ok: false, status: 400, body: { error: "unknown_limit_kind" } };
}

function parseMythmirChapter(stageId) {
  const m = /^mythmir_(\d+)_f[123]$/.exec(String(stageId || ""));
  return m ? Number(m[1]) : 0;
}

/** Owned, distinct squad of exactly 3. */
function ownedSquad(profile, catIds) {
  const ids = Array.isArray(catIds) ? [...new Set(catIds.map(String).filter(Boolean))] : [];
  if (ids.length !== 3) return null;
  const cats = ids.map((id) => (profile.cats || []).find((c) => c.catId === id));
  return cats.every(Boolean) ? cats : null;
}

function pruneBattleTokens(profile, now = Date.now()) {
  const list = Object.entries(profile.battleTokens || {})
    .filter(([, t]) => now - Number(t?.createdAt || 0) < BATTLE_TOKEN_TTL_MS)
    .sort((a, b) => b[1].createdAt - a[1].createdAt)
    .slice(0, BATTLE_TOKENS_MAX);
  profile.battleTokens = Object.fromEntries(list);
}

function softDecayMmr(mmr, baseline = 1200, factor = 0.25) {
  return baseline + Math.round((mmr - baseline) * (1 - factor));
}

function prizeTierFor(rank, rankedWins) {
  if (rank === 1) return "top_1";
  if (rank >= 2 && rank <= 10) return "top_2_10";
  if (rank >= 11 && rank <= 100) return "top_11_100";
  if (rank >= 101 && rank <= 1000) return "top_101_1000";
  if (rankedWins >= 5) return "participation";
  return "none";
}

function buildStatePayload(acc, liveOps, now = Date.now()) {
  const p = acc.profile;
  const caps = capsFor(p, liveOps, now);
  const seasonId = liveOps?.season?.id || "mvp_beta_s1";
  const active = isPassActive(p, now);
  return {
    ok: true,
    mvpBeta: !!liveOps?.feature_flags?.mvp_beta,
    userId: acc.userId,
    login: acc.login,
    linkedEmail: acc.linkedEmail || p.linkedEmail || "",
    tutorialDone: !!p.tutorialDone,
    adsEnabled: false,
    shopGachaEnabled: !liveOps?.feature_flags?.mvp_beta,
    limits: {
      bowls: p.bowls,
      bowlsCap: caps.pve,
      pvpTickets: p.pvpTickets,
      pvpTicketsCap: caps.pvp,
      lastRefillUtcDate: p.lastRefillUtcDate,
    },
    catXp: {
      perBattle: catXpPerBattle(p, liveOps, now),
      curve: rankCurve(liveOps),
      maxRank: MAX_CAT_RANK,
    },
    gates: {
      passOnlyChapters: passOnlyChapters(liveOps),
      pohodyMinRank: pohodyMinRank(liveOps),
    },
    pass: {
      seasonId,
      owned: !!p.passOwned,
      active,
      activeUntil: p.passActiveUntil || 0,
      level: p.passLevel || 1,
      maxLevel: PASS_MAX_LEVEL,
      xp: p.passXp || 0,
      xpPerLevel: PASS_XP_PER_LEVEL,
      finaleReady: (p.passLevel || 1) >= PASS_MAX_LEVEL && p.passFinaleClaimedSeason !== seasonId,
      finaleClaimed: p.passFinaleClaimedSeason === seasonId,
      claimed: passClaimedDays(p, seasonId),
    },
    quests: questSnapshots(acc, liveOps),
    replaysCount: (p.replays || []).length,
    replaysMax: REPLAYS_MAX,
    profile: { ...p, battleTokens: undefined, reportedBattleIds: undefined },
  };
}

/**
 * @returns {Promise<boolean>} true if handled
 */
export async function handleMvpBetaApi(req, res, send, repoRoot) {
  const u = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  if (!u.pathname.startsWith("/api/dev/")) return false;

  const me = accountForRequest(req);
  let denied = false;
  const ownAccount = (id) => {
    const acc = getAccountById(id);
    if (acc && (!me || acc.userId !== me.userId)) {
      denied = true;
      return null;
    }
    return acc;
  };
  const json = (code, body) => {
    if (denied && code === 404) {
      code = me ? 403 : 401;
      body = { ok: false, error: me ? "forbidden" : "auth_required" };
    }
    return send(res, code, body, { "Content-Type": "application/json; charset=utf-8" });
  };

  const liveOps = loadLiveOps(repoRoot);
  const mvpBeta = !!liveOps?.feature_flags?.mvp_beta;

  // --- MVP State Snapshot ---
  if (u.pathname === "/api/dev/mvp/state" && req.method === "GET") {
    const userId = u.searchParams.get("userId") || "";
    const acc = ownAccount(userId);
    if (!acc) {
      if (userId === "local_smoke" || userId === "guest_smoke") {
        const guest = { userId, login: userId, profile: buildMvpStarterProfile(userId, userId) };
        ensureDailyReset(guest, liveOps);
        return json(200, buildStatePayload(guest, liveOps)), true;
      }
      return json(404, { ok: false, error: "unknown_user" }), true;
    }
    if (ensureDailyReset(acc, liveOps)) saveAccountsStore();
    return json(200, buildStatePayload(acc, liveOps)), true;
  }

  // --- Battle Pass day rewards: one claim per (season, track, day) across all clients ---
  if (u.pathname === "/api/dev/pass/claim" && req.method === "POST") {
    const body = await readBody(req);
    const acc = ownAccount(String(body.userId || "").trim());
    if (!acc) return json(404, { ok: false, error: "unknown_user" }), true;
    const p = acc.profile;
    const now = Date.now();
    ensureDailyReset(acc, liveOps);
    const seasonId = liveOps?.season?.id || "mvp_beta_s1";
    const ledger = passClaimLedger(p, seasonId);
    const active = isPassActive(p, now);
    const level = Math.max(1, Number(p.passLevel) || 1);
    const list = (Array.isArray(body.claims) ? body.claims : [{ track: body.track, day: body.day }])
      .slice(0, PASS_MAX_LEVEL * 2)
      .map((c) => ({ track: c?.track === "elite" ? "elite" : c?.track === "free" ? "free" : "", day: Number(c?.day) }))
      .sort((a, b) => a.day - b.day);
    const accepted = [];
    const rejected = [];
    let fishCredited = 0;
    for (const c of list) {
      let reason = "";
      if (!c.track || !Number.isInteger(c.day) || c.day < 1 || c.day > PASS_MAX_LEVEL) reason = "bad_claim";
      else if (ledger[c.track][c.day]) reason = "already_claimed";
      else if (c.track === "elite" && !active) reason = "pass_inactive";
      else if (c.track === "free" && c.day > level) reason = "level_locked";
      else if (c.track === "free" && c.day === PASS_MAX_LEVEL) {
        for (let d = 1; d < PASS_MAX_LEVEL; d++) {
          if (!ledger.free[d]) {
            reason = "finale_locked";
            break;
          }
        }
      }
      if (reason) {
        rejected.push({ ...c, reason });
        continue;
      }
      ledger[c.track][c.day] = now;
      const fish = passFishFor(c.track, c.day);
      fishCredited += fish;
      accepted.push({ ...c, fish });
    }
    if (fishCredited) p.fish = (p.fish || 0) + fishCredited;
    if (accepted.length) saveAccountsStore();
    return (
      json(200, {
        ok: true,
        accepted,
        rejected,
        fishCredited,
        fish: p.fish || 0,
        claimed: passClaimedDays(p, seasonId),
      }),
      true
    );
  }

  // --- Public profile: nickname + avatar (seen by friends / chat) ---
  if (u.pathname === "/api/dev/account/profile" && req.method === "POST") {
    const body = await readBody(req);
    const acc = ownAccount(String(body.userId || "").trim());
    if (!acc) return json(404, { ok: false, error: "unknown_user" }), true;
    if (body.nickname !== undefined) {
      const nick = String(body.nickname || "").trim();
      if (!NICK_RE.test(nick)) return json(400, { ok: false, error: "bad_nick" }), true;
      const low = nick.toLowerCase();
      if (RESERVED_NICKS.has(low)) return json(409, { ok: false, error: "nick_taken" }), true;
      const clash = listAllAccounts().some(
        (o) =>
          o.userId !== acc.userId &&
          (String(o.login || "").toLowerCase() === low ||
            String(o.userId || "").toLowerCase() === low ||
            String(o.profile?.nickname || "").toLowerCase() === low),
      );
      if (clash) return json(409, { ok: false, error: "nick_taken" }), true;
      acc.profile.nickname = nick;
    }
    if (body.avatarIdx !== undefined) {
      const idx = Number(body.avatarIdx);
      if (!Number.isInteger(idx) || idx < 0 || idx >= AVATAR_COUNT) {
        return json(400, { ok: false, error: "bad_avatar" }), true;
      }
      acc.profile.avatarIdx = idx;
    }
    saveAccountsStore();
    return json(200, { ok: true, nickname: acc.profile.nickname || "", avatarIdx: acc.profile.avatarIdx ?? 0 }), true;
  }

  // --- Email Link (cross-client sync: TG / Web / Android / iOS) ---
  if (u.pathname === "/api/dev/account/email" && req.method === "POST") {
    const body = await readBody(req);
    const userId = String(body.userId || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const acc = ownAccount(userId);
    if (!acc) return json(404, { ok: false, error: "unknown_user" }), true;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      return json(400, { ok: false, error: "invalid_email" }), true;
    }
    const existing = findAccountByEmail(email);
    if (existing && existing.userId !== acc.userId) {
      return json(409, { ok: false, error: "email_already_linked" }), true;
    }
    const current = String(acc.linkedEmail || "").toLowerCase();
    if (current && String(body.currentEmail || "").trim().toLowerCase() !== current) {
      return json(400, { ok: false, error: "wrong_current_email" }), true;
    }
    const codeErr = consumeEmailCode("verify", email, acc.userId, body.code);
    if (codeErr) return json(400, { ok: false, error: codeErr }), true;
    acc.linkedEmail = email;
    acc.profile.linkedEmail = email;
    saveAccountsStore();
    return json(200, { ok: true, userId: acc.userId, linkedEmail: email }), true;
  }

  // --- Password change (settings) ---
  if (u.pathname === "/api/dev/account/password" && req.method === "POST") {
    const body = await readBody(req);
    const userId = String(body.userId || "").trim();
    const login = String(body.login || "").trim();
    const currentPassword = String(body.currentPassword ?? "");
    const newPassword = String(body.newPassword ?? "");
    const acc = ownAccount(userId) || (login ? ownAccount(login) : null);
    if (!acc) return json(404, { ok: false, error: "unknown_user" }), true;
    if (newPassword.length < 4) return json(400, { ok: false, error: "weak_password" }), true;
    if (String(acc.password) !== currentPassword) {
      return json(401, { ok: false, error: "bad_password" }), true;
    }
    acc.password = newPassword;
    saveAccountsStore();
    return json(200, { ok: true, userId: acc.userId }), true;
  }

  // --- Tutorial Complete (§5.1 reward: +50 MIFOUS + 1 potion_life; no jar key in MVP Beta) ---
  if (u.pathname === "/api/dev/account/tutorial/complete" && req.method === "POST") {
    const body = await readBody(req);
    const acc = ownAccount(body.userId);
    if (!acc) return json(404, { ok: false, error: "unknown_user" }), true;
    ensureDailyReset(acc, liveOps);
    const already = !!acc.profile.tutorialDone;
    if (!already) {
      acc.profile.tutorialDone = true;
      acc.profile.fish = (acc.profile.fish || 0) + 50;
      const life = (acc.profile.potions || []).find((x) => x.potionId === "potion_life");
      if (life) life.count += 1;
      else acc.profile.potions.push({ potionId: "potion_life", count: 1 });
      if (!mvpBeta) acc.profile.jarKey = (acc.profile.jarKey || 0) + 1;
      saveAccountsStore();
    }
    return json(200, {
      ok: true,
      alreadyCompleted: already,
      reward: already ? null : { fish: 50, potion_life: 1 },
      state: buildStatePayload(acc, liveOps),
    }), true;
  }

  // --- Save 3v3 Team Preset ---
  if (u.pathname === "/api/dev/account/preset" && req.method === "POST") {
    const body = await readBody(req);
    const acc = ownAccount(body.userId);
    if (!acc) return json(404, { ok: false, error: "unknown_user" }), true;
    const idx = Math.max(0, Math.min(4, Number(body.index || 0) | 0));
    const name = String(body.name || `Отряд ${idx + 1}`).slice(0, 32);
    const catIds = Array.isArray(body.catIds) ? body.catIds.map(String).filter(Boolean).slice(0, 3) : [];
    if (catIds.length !== 3) return json(400, { ok: false, error: "preset_need_3_cats" }), true;
    if (new Set(catIds).size !== 3) return json(400, { ok: false, error: "preset_duplicate_cat" }), true;
    const owned = new Set((acc.profile.cats || []).map((c) => c.catId));
    if (!catIds.every((id) => owned.has(id))) {
      return json(400, { ok: false, error: "preset_cat_not_owned" }), true;
    }
    if (!Array.isArray(acc.profile.presets)) acc.profile.presets = [];
    acc.profile.presets[idx] = { name, catIds };
    saveAccountsStore();
    return json(200, { ok: true, index: idx, preset: acc.profile.presets[idx], presets: acc.profile.presets }), true;
  }

  // --- QA only: grant cat rank XP by hand (players earn XP via /api/dev/battle/finish) ---
  if (u.pathname === "/api/dev/account/cat-xp" && req.method === "POST") {
    const body = await readBody(req);
    const acc = ownAccount(body.userId);
    if (!acc) return json(404, { ok: false, error: "unknown_user" }), true;
    if (!isQaLogin(acc.login)) return json(403, { ok: false, error: "qa_only" }), true;
    ensureDailyReset(acc, liveOps);
    const resXp = awardCatsXp(acc.profile, body.catIds, Number(body.xp ?? body.baseXp ?? 0), liveOps);
    saveAccountsStore();
    return json(200, { ok: true, ...resXp, state: buildStatePayload(acc, liveOps) }), true;
  }

  // --- Server-Side Daily Limits Spend (D-173: 3/5 Free · 5/10 Pass ACTIVE) ---
  if (u.pathname === "/api/dev/limits/spend" && req.method === "POST") {
    const body = await readBody(req);
    const acc = ownAccount(body.userId);
    if (!acc) return json(404, { ok: false, error: "unknown_user" }), true;
    ensureDailyReset(acc, liveOps);
    const sp = spendEnergy(acc, liveOps, String(body.kind || "pve").toLowerCase());
    if (!sp.ok) return json(sp.status, { ok: false, ...sp.body }), true;
    saveAccountsStore();
    return json(200, { ok: true, ...sp.body, state: buildStatePayload(acc, liveOps) }), true;
  }

  // --- Battle start (D-173): gates + energy spend + one-time XP token ---
  if (u.pathname === "/api/dev/battle/start" && req.method === "POST") {
    const body = await readBody(req);
    const acc = ownAccount(body.userId);
    if (!acc) return json(404, { ok: false, error: "unknown_user" }), true;
    ensureDailyReset(acc, liveOps);
    const p = acc.profile;
    const mode = String(body.mode || "").toLowerCase();
    const now = Date.now();
    const pass = isPassActive(p, now);

    if (mode === "dungeon" || mode === "raid") {
      if (!pass) return json(403, { ok: false, error: "pass_required", mode }), true;
      const squad = ownedSquad(p, body.catIds);
      if (!squad) return json(400, { ok: false, error: "squad_need_3_owned_cats" }), true;
      const need = pohodyMinRank(liveOps);
      const low = squad.filter((c) => catRank(c) < need).map((c) => ({ catId: c.catId, rank: catRank(c) }));
      if (low.length) return json(403, { ok: false, error: "squad_rank_too_low", need, low }), true;
      return json(200, { ok: true, mode, token: "", xpPerCat: 0, state: buildStatePayload(acc, liveOps, now) }), true;
    }

    let kind;
    if (mode === "pve") {
      const ch = parseMythmirChapter(body.stageId);
      if (!ch) return json(400, { ok: false, error: "bad_stage" }), true;
      if (!pass && passOnlyChapters(liveOps).includes(ch)) {
        return json(403, { ok: false, error: "pass_required", chapter: ch }), true;
      }
      kind = "pve";
    } else if (mode === "pvp" || mode === "pvp_ranked" || mode === "pvp_casual") {
      kind = "pvp";
    } else if (mode === "pvp_friendly" || mode === "practice") {
      const sp = spendEnergy(acc, liveOps, mode);
      saveAccountsStore();
      return json(200, { ok: true, mode, token: "", xpPerCat: 0, ...sp.body, state: buildStatePayload(acc, liveOps, now) }), true;
    } else {
      return json(400, { ok: false, error: "unknown_battle_mode" }), true;
    }

    const squad = ownedSquad(p, body.catIds);
    if (!squad) return json(400, { ok: false, error: "squad_need_3_owned_cats" }), true;
    const sp = spendEnergy(acc, liveOps, kind);
    if (!sp.ok) return json(sp.status, { ok: false, ...sp.body }), true;
    pruneBattleTokens(p, now);
    const token = crypto.randomBytes(12).toString("hex");
    const xpPerCat = catXpPerBattle(p, liveOps, now);
    p.battleTokens[token] = {
      mode: kind,
      stageId: String(body.stageId || ""),
      catIds: squad.map((c) => c.catId),
      xpPerCat,
      createdAt: now,
    };
    saveAccountsStore();
    return json(200, { ok: true, mode: kind, token, xpPerCat, ...sp.body, state: buildStatePayload(acc, liveOps, now) }), true;
  }

  // --- Battle finish (D-173): win or loss, same XP to the 3 squad cats; token burns once ---
  if (u.pathname === "/api/dev/battle/finish" && req.method === "POST") {
    const body = await readBody(req);
    const acc = ownAccount(body.userId);
    if (!acc) return json(404, { ok: false, error: "unknown_user" }), true;
    const p = acc.profile;
    pruneBattleTokens(p);
    const token = String(body.token || "");
    const entry = token ? p.battleTokens[token] : null;
    if (!entry) return json(409, { ok: false, error: "battle_token_unknown_or_used" }), true;
    delete p.battleTokens[token];
    const xp = awardCatsXp(p, entry.catIds, entry.xpPerCat, liveOps);
    saveAccountsStore();
    return json(200, {
      ok: true,
      mode: entry.mode,
      result: String(body.result || ""),
      catXp: xp,
      state: buildStatePayload(acc, liveOps),
    }), true;
  }

  // --- Shop: Block shop-gacha / gacha_jar in MVP Beta (D-066) ---
  if ((u.pathname === "/api/dev/shop/open-jar" || u.pathname === "/api/dev/shop/gacha") && req.method === "POST") {
    if (mvpBeta) {
      return json(403, { ok: false, error: "shop_gacha_disabled_in_mvp_beta" }), true;
    }
    return json(501, { ok: false, error: "jar_stub_only" }), true;
  }

  // --- Shop: Direct Cat Purchase ---
  if (u.pathname === "/api/dev/shop/buy-cat" && req.method === "POST") {
    const body = await readBody(req);
    const acc = ownAccount(body.userId);
    if (!acc) return json(404, { ok: false, error: "unknown_user" }), true;
    ensureDailyReset(acc, liveOps);

    const templateId = String(body.templateId || "shop_mage_fire").trim();
    const spec = SHOP_COMMON_COMBAT.find((c) => c.templateId === templateId);
    if (!spec) return json(400, { ok: false, error: "unknown_cat_template" }), true;
    if ((acc.profile.cats || []).some((c) => c.templateId === templateId && !c.isBred)) {
      return json(409, { ok: false, error: "cat_already_owned", templateId }), true;
    }

    const currency = String(body.currency || "fish").toLowerCase();
    if (currency === "yarn") {
      const price = DIRECT_CAT_PRICE_YARN;
      if ((acc.profile.yarn || 0) < price) {
        return json(400, { ok: false, error: "insufficient_yarn", need: price, have: acc.profile.yarn || 0 }), true;
      }
      acc.profile.yarn -= price;
    } else {
      const price = DIRECT_CAT_PRICE_FISH;
      if ((acc.profile.fish || 0) < price) {
        return json(400, { ok: false, error: "insufficient_fish", need: price, have: acc.profile.fish || 0 }), true;
      }
      acc.profile.fish -= price;
    }

    const cat = {
      catId: `${acc.userId}_shop_${Date.now().toString(36)}_${(acc.profile.cats || []).length + 1}`,
      templateId: spec.templateId,
      role: spec.role,
      element: spec.element,
      level: 1,
      xp: 0,
      rarity: "common",
      origin: "shop",
      pendantId: "",
      bowByPart: {},
    };
    acc.profile.cats.push(cat);
    saveAccountsStore();
    return json(200, { ok: true, cat, state: buildStatePayload(acc, liveOps) }), true;
  }

  // --- Shop: potions, keys, runes, breed token, gold pack ---
  if (u.pathname === "/api/dev/shop/buy" && req.method === "POST") {
    const body = await readBody(req);
    const acc = ownAccount(body.userId);
    if (!acc) return json(404, { ok: false, error: "unknown_user" }), true;
    ensureDailyReset(acc, liveOps);
    ensureMvpFields(acc);
    const sku = String(body.sku || "").trim();
    const offer = SHOP_SKU[sku];
    if (!offer) return json(400, { ok: false, error: "unknown_sku" }), true;
    const bag = offer.currency === "yarn" ? "yarn" : "fish";
    const have = Number(acc.profile[bag] || 0);
    if (have < offer.price) {
      return json(400, { ok: false, error: bag === "yarn" ? "insufficient_yarn" : "insufficient_fish", need: offer.price, have }), true;
    }
    acc.profile[bag] = have - offer.price;
    if (offer.fish) acc.profile.fish = Number(acc.profile.fish || 0) + offer.fish;
    if (offer.mat) {
      acc.profile.shopItems[offer.mat] = Number(acc.profile.shopItems[offer.mat] || 0) + offer.qty;
    }
    saveAccountsStore();
    return json(200, { ok: true, sku, state: buildStatePayload(acc, liveOps) }), true;
  }

  // --- Shop: Buy / Activate Battle Pass (Pack C: 4 PvE / 10 PvP + ×2 Cat XP + Finale Cat) ---
  if (u.pathname === "/api/dev/shop/buy-pass" && req.method === "POST") {
    const body = await readBody(req);
    const acc = ownAccount(body.userId);
    if (!acc) return json(404, { ok: false, error: "unknown_user" }), true;
    ensureDailyReset(acc, liveOps);

    const now = Date.now();
    const wasActive = isPassActive(acc.profile, now);
    const oldCaps = capsFor(acc.profile, liveOps, now);
    if (PASS_PRICE_YARN > 0 && (acc.profile.yarn || 0) < PASS_PRICE_YARN) {
      return json(400, { ok: false, error: "insufficient_yarn" }), true;
    }
    acc.profile.passOwned = true;
    acc.profile.passActiveUntil = now + PASS_DURATION_MS;
    const newCaps = capsFor(acc.profile, liveOps, now);
    if (!wasActive) {
      const addPve = Math.max(0, newCaps.pve - oldCaps.pve);
      const addPvp = Math.max(0, newCaps.pvp - oldCaps.pvp);
      acc.profile.bowls = Math.min(newCaps.pve, (acc.profile.bowls || 0) + addPve);
      acc.profile.pvpTickets = Math.min(newCaps.pvp, (acc.profile.pvpTickets || 0) + addPvp);
    }
    saveAccountsStore();
    return json(200, {
      ok: true,
      activated: true,
      limits: { bowls: acc.profile.bowls, bowlsCap: newCaps.pve, pvpTickets: acc.profile.pvpTickets, pvpTicketsCap: newCaps.pvp },
      state: buildStatePayload(acc, liveOps, now),
    }), true;
  }

  // --- Battle Pass Progress ---
  if (u.pathname === "/api/dev/pass/progress" && req.method === "POST") {
    const body = await readBody(req);
    const acc = ownAccount(body.userId);
    if (!acc) return json(404, { ok: false, error: "unknown_user" }), true;
    if (!isQaLogin(acc.login) && !DEV_TOOLS) return json(403, { ok: false, error: "qa_only" }), true;
    ensureDailyReset(acc, liveOps);
    awardPassXp(acc.profile, Number(body.addXp || 0), Number(body.addLevels || 0));
    saveAccountsStore();
    return json(200, { ok: true, state: buildStatePayload(acc, liveOps) }), true;
  }

  // --- Battle Pass Completion -> 1 Random Cat (Server RNG, NOT shop gacha_jar, D-066) ---
  if (u.pathname === "/api/dev/pass/complete" && req.method === "POST") {
    const body = await readBody(req);
    const acc = ownAccount(body.userId);
    if (!acc) return json(404, { ok: false, error: "unknown_user" }), true;
    ensureDailyReset(acc, liveOps);

    const seasonId = liveOps?.season?.id || "mvp_beta_s1";
    if (acc.profile.passFinaleClaimedSeason === seasonId) {
      return json(409, { ok: false, error: "pass_finale_already_claimed" }), true;
    }
    if ((acc.profile.passLevel || 1) < PASS_MAX_LEVEL) {
      return json(400, {
        ok: false,
        error: "pass_not_completed",
        level: acc.profile.passLevel || 1,
        requiredLevel: PASS_MAX_LEVEL,
      }), true;
    }
    const idx = crypto.randomInt(0, SHOP_COMMON_COMBAT.length);
    const spec = SHOP_COMMON_COMBAT[idx];
    const cat = {
      catId: `${acc.userId}_pass_finale_${seasonId}`,
      templateId: spec.templateId,
      role: spec.role,
      element: spec.element,
      level: 1,
      xp: 0,
      rarity: "rare",
      origin: "pass_finale",
      pendantId: "",
      bowByPart: {},
    };
    acc.profile.cats.push(cat);
    acc.profile.passFinaleClaimedSeason = seasonId;
    saveAccountsStore();
    return json(200, {
      ok: true,
      cat,
      rngSource: "server",
      notShopGacha: true,
      seasonId,
      state: buildStatePayload(acc, liveOps),
    }), true;
  }

  // --- Daily Quests (separate from bowls/tickets) ---
  if (u.pathname === "/api/dev/quests" && req.method === "GET") {
    const acc = ownAccount(u.searchParams.get("userId") || "");
    if (!acc) return json(404, { ok: false, error: "unknown_user" }), true;
    if (ensureDailyReset(acc, liveOps)) saveAccountsStore();
    return json(200, {
      ok: true,
      day: acc.profile.dailyQuestDay,
      quests: questSnapshots(acc, liveOps),
    }), true;
  }

  if (u.pathname === "/api/dev/quests/claim" && req.method === "POST") {
    const body = await readBody(req);
    const acc = ownAccount(body.userId);
    if (!acc) return json(404, { ok: false, error: "unknown_user" }), true;
    ensureDailyReset(acc, liveOps);
    const questId = String(body.questId || "").trim();
    const def = getQuestDefs(liveOps).find((q) => q.quest_id === questId);
    if (!def) return json(404, { ok: false, error: "unknown_quest" }), true;
    const st = acc.profile.dailyQuests[questId] || { progress: 0, claimed: false };
    if ((st.progress || 0) < def.target) {
      return json(400, { ok: false, error: "quest_not_ready", progress: st.progress || 0, target: def.target }), true;
    }
    if (st.claimed) return json(409, { ok: false, error: "quest_already_claimed" }), true;
    st.claimed = true;
    acc.profile.dailyQuests[questId] = st;
    acc.profile.fish = (acc.profile.fish || 0) + (def.reward_fish || 0);
    awardPassXp(acc.profile, def.reward_pass_xp || 0, 0);
    saveAccountsStore();
    return json(200, {
      ok: true,
      questId,
      reward: { fish: def.reward_fish || 0, passXp: def.reward_pass_xp || 0 },
      state: buildStatePayload(acc, liveOps),
    }), true;
  }

  // --- PvP Match Report (MMR only on ranked; saves replay ≤ 10; cat XP is /api/dev/battle/finish) ---
  if (u.pathname === "/api/dev/pvp/report" && req.method === "POST") {
    const body = await readBody(req);
    const acc = ownAccount(body.userId);
    if (!acc) return json(404, { ok: false, error: "unknown_user" }), true;
    ensureDailyReset(acc, liveOps);

    const mode = String(body.mode || "ranked").toLowerCase();
    const won = !!body.won;
    const reportedId = String(body.battleId || "").trim();
    if (mode === "ranked" && !reportedId) {
      return json(400, { ok: false, error: "battle_id_required" }), true;
    }
    if (!Array.isArray(acc.profile.reportedBattleIds)) acc.profile.reportedBattleIds = [];
    if (reportedId && acc.profile.reportedBattleIds.includes(reportedId)) {
      return json(200, {
        ok: true,
        mode,
        won,
        alreadyReported: true,
        mmr: acc.profile.mmr,
        mmrDelta: 0,
        replaysCount: (acc.profile.replays || []).length,
        replaysMax: REPLAYS_MAX,
        state: buildStatePayload(acc, liveOps),
      }), true;
    }
    if (reportedId) {
      acc.profile.reportedBattleIds = [reportedId, ...acc.profile.reportedBattleIds].slice(0, REPORTED_BATTLES_MAX);
    }
    let mmrDelta = 0;
    if (mode === "ranked") {
      mmrDelta = won ? 25 : -18;
      acc.profile.mmr = Math.max(800, (acc.profile.mmr || 1200) + mmrDelta);
      if (won) acc.profile.rankedWins = (acc.profile.rankedWins || 0) + 1;
      else acc.profile.rankedLosses = (acc.profile.rankedLosses || 0) + 1;
      if (won) {
        acc.profile.fish = (acc.profile.fish || 0) + 25;
        acc.profile.medals = (acc.profile.medals || 0) + 5;
      }
    }

    const battleId = reportedId || `b_${mode}_${Date.now().toString(36)}`;
    const replayEntry = {
      battleId,
      matchId: String(body.matchId || ""),
      mode,
      seed: Number(body.seed || 0),
      result: won ? "p1_win" : "p2_win",
      opponent: String(body.opponent || "Соперник").slice(0, 48),
      frameCount: Array.isArray(body.frames) ? body.frames.length : Math.max(1, Number(body.frameCount || 6)),
      frames: Array.isArray(body.frames) ? body.frames.slice(0, 60) : [{ turn: 1, result: won ? "p1_win" : "p2_win" }],
      ts: Date.now(),
    };
    const filtered = (acc.profile.replays || []).filter((r) => r.battleId !== battleId);
    acc.profile.replays = [replayEntry, ...filtered].slice(0, REPLAYS_MAX);
    saveAccountsStore();
    return json(200, {
      ok: true,
      mode,
      won,
      mmr: acc.profile.mmr,
      mmrDelta,
      replaysCount: acc.profile.replays.length,
      replaysMax: REPLAYS_MAX,
      state: buildStatePayload(acc, liveOps),
    }), true;
  }

  // --- Replays List & Detail (≤ 10 newest) ---
  if (u.pathname === "/api/dev/replays" && req.method === "GET") {
    const acc = ownAccount(u.searchParams.get("userId") || "");
    if (!acc) return json(404, { ok: false, error: "unknown_user" }), true;
    const list = (acc.profile.replays || []).slice(0, REPLAYS_MAX).map(({ frames, ...meta }) => meta);
    return json(200, { ok: true, max: REPLAYS_MAX, replays: list }), true;
  }

  if (u.pathname === "/api/dev/replays/get" && req.method === "GET") {
    const acc = ownAccount(u.searchParams.get("userId") || "");
    const battleId = String(u.searchParams.get("battleId") || "").trim();
    if (!acc) return json(404, { ok: false, error: "unknown_user" }), true;
    const item = (acc.profile.replays || []).find((r) => r.battleId === battleId);
    if (!item) return json(404, { ok: false, error: "replay_not_found" }), true;
    return json(200, { ok: true, replay: item }), true;
  }

  // --- Season & Leaderboard (28d, prizes, soft MMR decay, anti-P2W) ---
  if (u.pathname === "/api/dev/season" && req.method === "GET") {
    const userId = String(u.searchParams.get("userId") || "").trim();
    const s = liveOps?.season || {};
    const baseline = Number(s.mmr_baseline || 1200);
    const decay = Number(s.soft_decay_factor ?? 0.25);
    const all = listAllAccounts()
      .map((a) => ({
        userId: a.userId,
        login: a.login,
        name: a.profile?.nickname || a.login,
        mmr: Number(a.profile?.mmr || baseline),
        wins: Number(a.profile?.rankedWins || 0),
        losses: Number(a.profile?.rankedLosses || 0),
        cats: (a.profile?.cats || []).length,
      }))
      .sort((a, b) => b.mmr - a.mmr || b.wins - a.wins || a.login.localeCompare(b.login));

    const leaderboard = all.slice(0, 100).map((row, idx) => ({
      rank: idx + 1,
      ...row,
      winRate: row.wins + row.losses > 0 ? Math.round((row.wins / (row.wins + row.losses)) * 100) : 0,
      prizeTier: prizeTierFor(idx + 1, row.wins),
    }));

    const me = userId ? leaderboard.find((r) => r.userId === userId || r.login === userId) || null : null;
    return json(200, {
      ok: true,
      season: {
        id: s.id || "mvp_beta_s1",
        name_ru: s.name_ru || "Сезон I · MVP Beta",
        name_en: s.name_en || "Season I · MVP Beta",
        durationDays: Number(s.duration_days || 28),
        antiP2W: true,
        softDecayFactor: decay,
        mmrBaseline: baseline,
        prizes: Array.isArray(s.prizes) ? s.prizes : [],
      },
      me: me
        ? {
            ...me,
            nextSeasonMmrPreview: softDecayMmr(me.mmr, baseline, decay),
          }
        : null,
      leaderboard,
    }), true;
  }

  return false;
}
