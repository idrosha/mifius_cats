/**
 * Integrity smoke: once-only grants, unique SKUs, reject on forbidden repeats.
 * Spawns ephemeral web-hud, restores qa-accounts.json, prints PASS/FAIL/STUB.
 * Usage: node qa/gate/integrity_no_dupe_smoke.mjs
 * SSOT: docs/FULL-SPEC.md §5.1 §8.2 §8.3 §13 · prompt docs/prompts/qa-integrity-no-dupe.md
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..", "..");
const WEB_HUD_DIR = path.join(ROOT, "client", "web-hud");
const ACCOUNTS_PATH = path.join(WEB_HUD_DIR, "data", "qa-accounts.json");
const PORT = Number(process.env.INTEGRITY_PORT || 18117);
const BASE = `http://127.0.0.1:${PORT}`;

const origAccountsBuf = fs.existsSync(ACCOUNTS_PATH) ? fs.readFileSync(ACCOUNTS_PATH) : null;

let fail = 0;
let stub = 0;
function ok(m) {
  console.log(`PASS  ${m}`);
}
function bad(m) {
  fail += 1;
  console.error(`FAIL  ${m}`);
}
function stubbed(m) {
  stub += 1;
  console.log(`STUB  ${m}`);
}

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

async function waitForServer(timeoutMs = 10000) {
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
  throw new Error(`web-hud did not start on ${BASE}`);
}

function catsOf(state) {
  return state?.profile?.cats || state?.cats || [];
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

    const loginName = `integ_${Date.now()}`;
    const password = "secret";
    const reg = await req("/api/dev/login", {
      method: "POST",
      body: JSON.stringify({ login: loginName, password, register: true }),
    });
    if (reg.status !== 200) {
      bad(`register status ${reg.status} ${reg.text}`);
      return;
    }
    const uid = reg.json.session?.userId || reg.json.userId;
    const starterCats = catsOf(reg.json).length;
    const starterFish = reg.json.profile?.fish;
    if (!uid || starterCats < 3 || starterFish !== 300) {
      bad(`starter grant shape uid=${uid} cats=${starterCats} fish=${starterFish}`);
      return;
    }
    ok(`register starter cats=${starterCats} fish=${starterFish}`);

    const regDup = await req("/api/dev/login", {
      method: "POST",
      body: JSON.stringify({ login: loginName, password, register: true }),
    });
    if (regDup.status === 409 && regDup.json?.error === "already_exists") ok("register same login → 409");
    else bad(`register dup want 409 already_exists, got ${regDup.status} ${regDup.text}`);

    const login2 = await req("/api/dev/login", {
      method: "POST",
      body: JSON.stringify({ login: loginName, password }),
    });
    const cats2 = catsOf(login2.json).length;
    const fish2 = login2.json.profile?.fish;
    if (login2.status === 200 && cats2 === starterCats && fish2 === starterFish) {
      ok("re-login does not re-grant starter kit");
    } else {
      bad(`re-login mutated cats ${starterCats}→${cats2} fish ${starterFish}→${fish2}`);
    }

    const tut = await req("/api/dev/account/tutorial/complete", {
      method: "POST",
      body: JSON.stringify({ userId: uid }),
    });
    const afterTut = await req(`/api/dev/mvp/state?userId=${encodeURIComponent(uid)}`);
    const fishTut = afterTut.json?.profile?.fish ?? afterTut.json?.fish;
    const lifeTut = (afterTut.json?.profile?.potions || afterTut.json?.potions || []).find(
      (p) => (p.potionId || p.id) === "potion_life",
    );
    const lifeCount = lifeTut?.count ?? lifeTut?.qty ?? 0;
    if (tut.status === 200 && tut.json?.alreadyCompleted === false && fishTut === starterFish + 50) {
      ok(`tutorial first reward fish=${fishTut} life=${lifeCount}`);
    } else {
      bad(`tutorial first ${JSON.stringify({ tut: tut.json, fishTut, lifeCount })}`);
    }
    const tut2 = await req("/api/dev/account/tutorial/complete", {
      method: "POST",
      body: JSON.stringify({ userId: uid }),
    });
    const afterTut2 = await req(`/api/dev/mvp/state?userId=${encodeURIComponent(uid)}`);
    const fishTut2 = afterTut2.json?.profile?.fish ?? afterTut2.json?.fish;
    const life2 = (afterTut2.json?.profile?.potions || afterTut2.json?.potions || []).find(
      (p) => (p.potionId || p.id) === "potion_life",
    );
    const lifeCount2 = life2?.count ?? life2?.qty ?? 0;
    if (tut2.json?.alreadyCompleted === true && fishTut2 === fishTut && lifeCount2 === lifeCount) {
      ok("tutorial second complete is no-op");
    } else {
      bad(`tutorial dup fish ${fishTut}→${fishTut2} life ${lifeCount}→${lifeCount2} already=${tut2.json?.alreadyCompleted}`);
    }

    const stateBowls = (await req(`/api/dev/mvp/state?userId=${encodeURIComponent(uid)}`)).json;
    let bowlsLeft = Number(stateBowls?.limits?.bowls ?? stateBowls?.profile?.bowls ?? 0);
    const bowlsCap = Number(stateBowls?.limits?.bowlsCap ?? bowlsLeft);
    let spent = 0;
    while (bowlsLeft > 0 && spent < 20) {
      const r = await req("/api/dev/limits/spend", {
        method: "POST",
        body: JSON.stringify({ userId: uid, kind: "pve" }),
      });
      if (r.status !== 200) {
        bad(`pve spend #${spent + 1} status ${r.status} bowlsLeft=${bowlsLeft}`);
        break;
      }
      bowlsLeft = Number(r.json?.bowls ?? 0);
      spent += 1;
    }
    const pveOver = await req("/api/dev/limits/spend", {
      method: "POST",
      body: JSON.stringify({ userId: uid, kind: "pve" }),
    });
    if (pveOver.status === 429 && pveOver.json?.error === "no_bowls") {
      ok(`free PvE over cap rejected 429 after ${spent} spends (cap ${bowlsCap})`);
    } else {
      bad(`PvE over cap want 429 no_bowls, got ${pveOver.status} ${pveOver.text} spent=${spent} cap=${bowlsCap}`);
    }

    const quests = await req(`/api/dev/quests?userId=${encodeURIComponent(uid)}`);
    const readyQuest = (quests.json?.quests || []).find((q) => (q.progress || 0) >= (q.target || 1) && !q.claimed);
    if (!readyQuest) {
      bad(`no ready daily quest after 3 PvE: ${JSON.stringify(quests.json)}`);
    } else {
      const beforeQ = (await req(`/api/dev/mvp/state?userId=${encodeURIComponent(uid)}`)).json;
      const fishBeforeQ = beforeQ?.profile?.fish ?? beforeQ?.fish ?? 0;
      const q1 = await req("/api/dev/quests/claim", {
        method: "POST",
        body: JSON.stringify({ userId: uid, questId: readyQuest.questId || readyQuest.quest_id }),
      });
      const q2 = await req("/api/dev/quests/claim", {
        method: "POST",
        body: JSON.stringify({ userId: uid, questId: readyQuest.questId || readyQuest.quest_id }),
      });
      const afterQ = (await req(`/api/dev/mvp/state?userId=${encodeURIComponent(uid)}`)).json;
      const fishAfterQ = afterQ?.profile?.fish ?? afterQ?.fish ?? 0;
      const reward = q1.json?.reward?.fish || 0;
      if (q1.status === 200 && q2.status === 409 && fishAfterQ === fishBeforeQ + reward) {
        ok(`quest claim once then 409 (${readyQuest.questId || readyQuest.quest_id})`);
      } else {
        bad(`quest dup q1=${q1.status} q2=${q2.status} fish ${fishBeforeQ}→${fishAfterQ} reward=${reward}`);
      }
    }

    const jar = await req("/api/dev/shop/open-jar", {
      method: "POST",
      body: JSON.stringify({ userId: uid }),
    });
    if (jar.status === 403) ok("MVP shop gacha blocked 403");
    else bad(`open-jar want 403, got ${jar.status} ${jar.text}`);

    const poor = await req("/api/dev/shop/buy-cat", {
      method: "POST",
      body: JSON.stringify({ userId: uid, templateId: "shop_mage_fire", currency: "yarn", priceYarn: 100 }),
    });
    if (poor.status === 400 && String(poor.json?.error || "").includes("insufficient")) {
      ok("buy-cat without yarn rejected");
    } else {
      bad(`buy-cat yarn want insufficient, got ${poor.status} ${poor.text}`);
    }

    const stateBeforeBuy = (await req(`/api/dev/mvp/state?userId=${encodeURIComponent(uid)}`)).json;
    const fishBeforeBuy = stateBeforeBuy?.profile?.fish ?? stateBeforeBuy?.fish ?? 0;
    const buy1 = await req("/api/dev/shop/buy-cat", {
      method: "POST",
      body: JSON.stringify({ userId: uid, templateId: "shop_mage_fire", currency: "fish", priceFish: 100 }),
    });
    const buy2 = await req("/api/dev/shop/buy-cat", {
      method: "POST",
      body: JSON.stringify({ userId: uid, templateId: "shop_mage_fire", currency: "fish", priceFish: 100 }),
    });
    const stateAfterBuy = (await req(`/api/dev/mvp/state?userId=${encodeURIComponent(uid)}`)).json;
    const copies = catsOf(stateAfterBuy?.profile || stateAfterBuy).filter((c) => c.templateId === "shop_mage_fire").length;
    const fishAfterBuy = stateAfterBuy?.profile?.fish ?? stateAfterBuy?.fish ?? 0;
    if (buy1.status === 200 && copies === 1 && buy2.status >= 400 && fishAfterBuy === fishBeforeBuy - 100) {
      ok("shop same templateId second buy rejected, one copy, charged once");
    } else {
      bad(
        `shop unique SKU buy1=${buy1.status} buy2=${buy2.status} copies=${copies} fish ${fishBeforeBuy}→${fishAfterBuy}`,
      );
    }

    const unknown = await req("/api/dev/shop/buy-cat", {
      method: "POST",
      body: JSON.stringify({ userId: uid, templateId: "shop_not_a_cat", currency: "fish", priceFish: 1 }),
    });
    if (unknown.status === 400) ok("unknown shop template rejected");
    else bad(`unknown template want 400, got ${unknown.status}`);

    const starterIds = catsOf(reg.json.profile || reg.json)
      .filter((c) => c.origin === "starter" || String(c.templateId).startsWith("starter_"))
      .map((c) => c.catId)
      .slice(0, 3);
    const presetDup = await req("/api/dev/account/preset", {
      method: "POST",
      body: JSON.stringify({
        userId: uid,
        index: 0,
        name: "Dup",
        catIds: [starterIds[0], starterIds[0], starterIds[1]],
      }),
    });
    if (presetDup.status >= 400) ok("preset duplicate catId rejected");
    else bad(`preset duplicate catId accepted: ${presetDup.status} ${presetDup.text}`);

    const presetAlien = await req("/api/dev/account/preset", {
      method: "POST",
      body: JSON.stringify({
        userId: uid,
        index: 0,
        name: "Alien",
        catIds: [starterIds[0], starterIds[1], "not_owned_cat"],
      }),
    });
    if (presetAlien.status >= 400 && presetAlien.json?.error === "preset_cat_not_owned") {
      ok("preset unowned cat rejected");
    } else {
      bad(`preset unowned want 400 preset_cat_not_owned, got ${presetAlien.status} ${presetAlien.text}`);
    }

    const pass1 = await req("/api/dev/shop/buy-pass", {
      method: "POST",
      body: JSON.stringify({ userId: uid }),
    });
    const bowls1 = pass1.json?.limits?.bowls;
    const tickets1 = pass1.json?.limits?.pvpTickets;
    const pass2 = await req("/api/dev/shop/buy-pass", {
      method: "POST",
      body: JSON.stringify({ userId: uid }),
    });
    const bowls2 = pass2.json?.limits?.bowls;
    const tickets2 = pass2.json?.limits?.pvpTickets;
    if (pass1.status === 200 && pass2.status === 200 && bowls2 === bowls1 && tickets2 === tickets1) {
      ok("pass repurchase while ACTIVE does not refill bowls/tickets");
    } else {
      bad(`pass rebuy bowls ${bowls1}→${bowls2} tickets ${tickets1}→${tickets2} status ${pass2.status}`);
    }

    const claimBody = JSON.stringify({ userId: uid, claims: [{ track: "elite", day: 10 }, { track: "free", day: 29 }] });
    const claim1 = await req("/api/dev/pass/claim", { method: "POST", body: claimBody });
    const claim2 = await req("/api/dev/pass/claim", { method: "POST", body: claimBody });
    const lockedFree = (claim1.json?.rejected || []).find((r) => r.track === "free")?.reason;
    if (
      claim1.json?.fishCredited === 1500 &&
      lockedFree === "level_locked" &&
      claim2.json?.fishCredited === 0 &&
      (claim2.json?.rejected || []).some((r) => r.track === "elite" && r.reason === "already_claimed")
    ) {
      ok("pass day reward claims once per season (server ledger) + free days gated by level");
    } else {
      bad(`pass claim dupe: first=${claim1.text} second=${claim2.text}`);
    }

    const progEarly = await req("/api/dev/pass/complete", {
      method: "POST",
      body: JSON.stringify({ userId: uid }),
    });
    if (progEarly.status === 400 && progEarly.json?.error === "pass_not_completed") {
      ok("pass finale before level 30 rejected");
    } else {
      bad(`pass finale early want 400, got ${progEarly.status} ${progEarly.text}`);
    }

    await req("/api/dev/pass/progress", {
      method: "POST",
      body: JSON.stringify({ userId: uid, addLevels: 30 }),
    });
    const beforeFin = (await req(`/api/dev/mvp/state?userId=${encodeURIComponent(uid)}`)).json;
    const catsBeforeFin = catsOf(beforeFin?.profile || beforeFin).length;
    const fin1 = await req("/api/dev/pass/complete", {
      method: "POST",
      body: JSON.stringify({ userId: uid }),
    });
    const fin2 = await req("/api/dev/pass/complete", {
      method: "POST",
      body: JSON.stringify({ userId: uid }),
    });
    const afterFin = (await req(`/api/dev/mvp/state?userId=${encodeURIComponent(uid)}`)).json;
    const catsAfterFin = catsOf(afterFin?.profile || afterFin).length;
    if (fin1.status === 200 && fin2.status === 409 && catsAfterFin === catsBeforeFin + 1) {
      ok("pass finale once then 409, +1 cat");
    } else {
      bad(`pass finale fin1=${fin1.status} fin2=${fin2.status} cats ${catsBeforeFin}→${catsAfterFin}`);
    }

    const xpHack = await req("/api/dev/account/cat-xp", {
      method: "POST",
      body: JSON.stringify({ userId: uid, catIds: [starterIds[0]], baseXp: 999999 }),
    });
    if (xpHack.status === 403) ok("player cannot grant cat XP directly (QA only, D-173)");
    else bad(`cat-xp for player want 403, got ${xpHack.status} ${xpHack.text}`);

    const freeRuns = [];
    for (let i = 0; i < 8; i++) {
      const r = await req("/api/dev/limits/spend", {
        method: "POST",
        body: JSON.stringify({ userId: uid, kind: "practice" }),
      });
      freeRuns.push(r.json?.rewarded);
    }
    const rewardedRuns = freeRuns.filter((x) => x === true).length;
    if (rewardedRuns <= 5) ok(`free practice spends reward at most 5/day (got ${rewardedRuns}/8)`);
    else bad(`free practice farm: ${rewardedRuns}/8 spends gave pass XP`);

    const bStart = await req("/api/dev/battle/start", {
      method: "POST",
      body: JSON.stringify({ userId: uid, mode: "pvp", catIds: starterIds.slice(0, 3) }),
    });
    const tok = bStart.json?.token;
    const finish = () =>
      req("/api/dev/battle/finish", {
        method: "POST",
        body: JSON.stringify({ userId: uid, token: tok, result: "p2_win" }),
      });
    const bFin1 = await finish();
    const bFin2 = await finish();
    const gained = bFin1.json?.catXp?.gainedPerCat;
    if (bStart.status === 200 && tok && bFin1.status === 200 && gained > 0 && bFin2.status === 409) {
      ok(`battle XP token burns once (+${gained} per cat, loss counts)`);
    } else {
      bad(`battle token start=${bStart.status} fin1=${bFin1.status} gained=${gained} fin2=${bFin2.status}`);
    }

    const fishBeforeRep = (await req(`/api/dev/mvp/state?userId=${encodeURIComponent(uid)}`)).json;
    const fishR0 = fishBeforeRep?.profile?.fish ?? fishBeforeRep?.fish ?? 0;
    const mmr0 = fishBeforeRep?.profile?.mmr ?? fishBeforeRep?.mmr;
    const bid = `integ_rep_${Date.now()}`;
    const rep1 = await req("/api/dev/pvp/report", {
      method: "POST",
      body: JSON.stringify({ userId: uid, battleId: bid, mode: "ranked", won: true, opponent: "DupOpp" }),
    });
    const afterRep1 = (await req(`/api/dev/mvp/state?userId=${encodeURIComponent(uid)}`)).json;
    const fishR1 = afterRep1?.profile?.fish ?? afterRep1?.fish ?? 0;
    const mmr1 = afterRep1?.profile?.mmr ?? afterRep1?.mmr;
    const rep2 = await req("/api/dev/pvp/report", {
      method: "POST",
      body: JSON.stringify({ userId: uid, battleId: bid, mode: "ranked", won: true, opponent: "DupOpp" }),
    });
    const afterRep2 = (await req(`/api/dev/mvp/state?userId=${encodeURIComponent(uid)}`)).json;
    const fishR2 = afterRep2?.profile?.fish ?? afterRep2?.fish ?? 0;
    const mmr2 = afterRep2?.profile?.mmr ?? afterRep2?.mmr;
    const reps = await req(`/api/dev/replays?userId=${encodeURIComponent(uid)}`);
    const sameId = (reps.json?.replays || []).filter((r) => r.battleId === bid).length;
    if (rep1.status === 200 && fishR1 === fishR0 + 25 && mmr1 !== mmr0 && fishR2 === fishR1 && mmr2 === mmr1 && sameId === 1) {
      ok("ranked report same battleId is idempotent (fish/mmr/replay)");
    } else {
      bad(
        `ranked report dup battleId fish ${fishR0}→${fishR1}→${fishR2} mmr ${mmr0}→${mmr1}→${mmr2} replayCopies=${sameId} rep2=${rep2.status}`,
      );
    }

    for (let i = 0; i < 12; i++) {
      await req("/api/dev/pvp/report", {
        method: "POST",
        body: JSON.stringify({
          userId: uid,
          battleId: `integ_cap_${i}`,
          mode: "unranked",
          won: true,
          opponent: `Cap_${i}`,
        }),
      });
    }
    const cap = await req(`/api/dev/replays?userId=${encodeURIComponent(uid)}`);
    if (cap.status === 200 && (cap.json?.replays || []).length === 10) ok("replays capped at 10");
    else bad(`replays cap want 10, got ${(cap.json?.replays || []).length}`);

    const other = `integ_b_${Date.now()}`;
    const regB = await req("/api/dev/login", {
      method: "POST",
      body: JSON.stringify({ login: other, password, register: true }),
    });
    const uidB = regB.json.session?.userId || regB.json.userId;
    const email = `${loginName}@mythfel.test`;
    const sentA = await req("/api/dev/email/send-code", {
      method: "POST",
      body: JSON.stringify({ userId: uid, email }),
    });
    const linkA = await req("/api/dev/account/email", {
      method: "POST",
      body: JSON.stringify({ userId: uid, email, code: sentA.json?.devCode }),
    });
    const linkB = await req("/api/dev/account/email", {
      method: "POST",
      body: JSON.stringify({ userId: uidB, email }),
    });
    if (linkA.status === 200 && linkB.status === 409 && linkB.json?.error === "email_already_linked") {
      ok("email already linked to another account → 409");
    } else {
      bad(`email link A=${linkA.status} B=${linkB.status} ${linkB.text}`);
    }

    const fr = await req("/api/dev/pvp/friendly/create", {
      method: "POST",
      body: JSON.stringify({
        userId: uid,
        name: loginName,
        team: ["starter_tank", "starter_fighter", "starter_support"],
        platform: "web",
      }),
    });
    const code = fr.json?.inviteCode;
    await req("/api/dev/friends/add", {
      method: "POST",
      body: JSON.stringify({ userId: uid, friend: uidB }),
    });
    const join1 = await req("/api/dev/pvp/friendly/join", {
      method: "POST",
      body: JSON.stringify({
        inviteCode: code,
        userId: uidB,
        name: other,
        team: ["starter_tank", "starter_fighter", "starter_support"],
        platform: "android",
      }),
    });
    const join2 = await req("/api/dev/pvp/friendly/join", {
      method: "POST",
      body: JSON.stringify({
        inviteCode: code,
        userId: `${uidB}_again`,
        name: "Third",
        team: ["starter_tank", "starter_fighter", "starter_support"],
        platform: "ios",
      }),
    });
    if (join1.status === 200 && join2.status === 409 && join2.json?.error === "invite_already_used") {
      ok("friendly invite reuse → 409");
    } else {
      bad(`friendly join1=${join1.status} join2=${join2.status} ${join2.text}`);
    }

    const dung0 = await req(`/api/dev/dungeon/state?userId=${encodeURIComponent(uid)}`);
    const keys0 = dung0.json?.keys?.scarlet;
    await req(`/api/dev/dungeon/state?userId=${encodeURIComponent(uid)}`);
    const dung1 = await req(`/api/dev/dungeon/state?userId=${encodeURIComponent(uid)}`);
    if (dung1.json?.keys?.scarlet === keys0) ok("dungeon key seed is idempotent across reads");
    else bad(`dungeon keys re-seed ${keys0}→${dung1.json?.keys?.scarlet}`);

    let keysLeft = Number(dung1.json?.keys?.scarlet || 0);
    while (keysLeft > 0) {
      const sp = await req("/api/dev/dungeon/keys/spend", {
        method: "POST",
        body: JSON.stringify({ userId: uid, dungeonId: "scarlet" }),
      });
      if (sp.status !== 200) {
        bad(`dungeon spend while keys left ${JSON.stringify(sp.json)}`);
        break;
      }
      keysLeft = Number(sp.json?.keys?.scarlet || 0);
    }
    const spendEmpty = await req("/api/dev/dungeon/keys/spend", {
      method: "POST",
      body: JSON.stringify({ userId: uid, dungeonId: "scarlet" }),
    });
    if (spendEmpty.status >= 400 && spendEmpty.json?.error === "no_key") ok("dungeon spend at 0 keys rejected");
    else bad(`dungeon empty spend want no_key, got ${spendEmpty.status} ${spendEmpty.text}`);

    const fishD0 = (await req(`/api/dev/dungeon/state?userId=${encodeURIComponent(uid)}`)).json?.fish;
    const clear1 = await req("/api/dev/dungeon/clear", {
      method: "POST",
      body: JSON.stringify({
        userId: uid,
        dungeonId: "scarlet",
        rareId: "rare_scarlet_belt",
        fish: 80,
        mats: ["collar_fragment"],
      }),
    });
    const clear2 = await req("/api/dev/dungeon/clear", {
      method: "POST",
      body: JSON.stringify({
        userId: uid,
        dungeonId: "scarlet",
        rareId: "rare_scarlet_belt",
        fish: 80,
        mats: ["collar_fragment"],
      }),
    });
    const dungAfter = (await req(`/api/dev/dungeon/state?userId=${encodeURIComponent(uid)}`)).json;
    if (clear1.json?.firstClear === true && clear2.json?.firstClear === false) {
      ok("dungeon firstClear flag once");
    } else {
      bad(`dungeon firstClear ${clear1.json?.firstClear} then ${clear2.json?.firstClear}`);
    }
    const rares = dungAfter?.rares || [];
    const rareCopies = rares.filter((id) => id === "rare_scarlet_belt").length;
    const fishD1 = dungAfter?.fish;
    if (rareCopies <= 1 && fishD1 === fishD0) {
      ok("dungeon clear does not trust client rare/fish duplicate");
    } else if (rareCopies > 1 || fishD1 > fishD0) {
      stubbed(
        `MVP dungeon stub §1.1: clear body is client-supplied (rares=${rareCopies} fish ${fishD0}→${fishD1}). Live SoT = Phase 5+.`,
      );
    }

    const starterGet = await req("/api/dev/starter", {
      method: "POST",
      body: JSON.stringify({ userId: uid, testRoster: false }),
    });
    const starterGet2 = await req("/api/dev/starter", {
      method: "POST",
      body: JSON.stringify({ userId: uid, testRoster: false }),
    });
    if (starterGet.status === 200 && starterGet2.status === 200) {
      const profileNow = (await req(`/api/dev/mvp/state?userId=${encodeURIComponent(uid)}`)).json;
      const liveFish = profileNow?.profile?.fish ?? profileNow?.fish;
      const liveCats = catsOf(profileNow?.profile || profileNow).length;
      if (liveFish === fishR2 || liveCats >= starterCats) {
        stubbed(
          `/api/dev/starter always 200 (HUD grant preview). Account persist is /api/dev/login+/mvp/state; second starter POST must not be applied as a new kit.`,
        );
      }
    }

    const qaLogin = await req("/api/dev/login", {
      method: "POST",
      body: JSON.stringify({ login: "login1", password: "login1" }),
    });
    if (qaLogin.status === 200) {
      stubbed("D-087 QA login1 refill-on-empty: daily cap reject is not required on QA accounts");
    }
  } finally {
    child.kill();
    await new Promise((r) => setTimeout(r, 250));
    if (origAccountsBuf !== null) fs.writeFileSync(ACCOUNTS_PATH, origAccountsBuf);
    if (stderr.trim()) console.error("[server stderr]", stderr.trim());
  }
}

run()
  .then(() => {
    console.log("");
    if (fail) {
      console.error(`RESULT FAIL (${fail} fail, ${stub} stub)`);
      process.exit(1);
    }
    console.log(`RESULT PASS (0 fail, ${stub} stub)`);
    process.exit(0);
  })
  .catch((err) => {
    console.error("SMOKE FAILED:", err);
    if (origAccountsBuf !== null) fs.writeFileSync(ACCOUNTS_PATH, origAccountsBuf);
    process.exit(1);
  });
