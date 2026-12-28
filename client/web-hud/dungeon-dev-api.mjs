/**
 * Dev SoT stub for coop dungeons: keys + party lobby (in-memory).
 * Mirrors backend/internal/economy/dungeon.go contracts for HUD smoke without Go.
 */
import fs from "node:fs";
import path from "node:path";
import { accountForRequest, getAccountById, saveAccountsStore } from "./accounts-dev-api.mjs";

const KEY_COST = { scarlet: 80, howl: 90, whisper: 110 };
const STARTER_KEYS = { scarlet: 3, howl: 2, whisper: 2 };
/** bossLoot.long.fish in dungeon_rewards_v1.json — most a single clear may credit. */
const CLEAR_FISH_MAX = 140;

/** Accounts share one gold wallet with the shop/pass; the local pool is for guests only. */
function walletFish(p) {
  const acc = getAccountById(p.userId);
  return acc ? Number(acc.profile?.fish || 0) : p.fish;
}

function setWalletFish(p, fish) {
  const acc = getAccountById(p.userId);
  if (acc) {
    acc.profile.fish = fish;
    saveAccountsStore();
  } else {
    p.fish = fish;
  }
}

/** @type {Map<string, any>} */
const players = new Map();
/** @type {Map<string, any>} */
const parties = new Map();

function loadCatalog(repoRoot) {
  const p = path.join(repoRoot, "content", "campaign", "dungeons_coop_v1.json");
  return JSON.parse(fs.readFileSync(p, "utf8"));
}

function ensurePlayer(userId) {
  const id = String(userId || "local_smoke");
  if (!players.has(id)) {
    players.set(id, {
      userId: id,
      fish: 500,
      keys: { ...STARTER_KEYS },
      firstClear: {},
      rares: [],
      mats: {},
      runs: 0,
      pendingRuns: {},
      seeded: true,
      partyCode: null,
    });
  }
  return players.get(id);
}

/** Origin «Походы» lobby: 3 seats × 3 cats; legacy boss lobby keeps 4 seats. */
const POHODY_SEATS = 3;
const LEGACY_SEATS = 4;
/** Shared countdown so every member's client starts the run together. */
const POHODY_LAUNCH_MS = 4000;

function partyCanStart(p) {
  const humans = p.members.filter((m) => !m.bot);
  if (!humans.length || !humans.every((m) => m.ready)) return false;
  if (p.seats !== POHODY_SEATS) return true;
  return Array.from({ length: p.seats }, (_, slot) => slot).every(
    (slot) => p.members.some((m) => m.slot === slot) || !!p.bots[slot],
  );
}

function partySnapshot(code) {
  const p = parties.get(code);
  if (!p) return null;
  return {
    code: p.code,
    kind: p.kind,
    dungeonId: p.dungeonId,
    raidId: p.raidId,
    path: p.path,
    fork: p.fork,
    hostId: p.hostId,
    seats: p.seats,
    bots: p.bots.slice(),
    members: p.members.map((m) => ({ ...m, tids: m.tids ? m.tids.slice() : undefined })),
    readyCount: p.members.filter((m) => m.ready).length,
    size: p.members.length,
    canStart: partyCanStart(p),
    launch: p.launch ? { seq: p.launch.seq, inMs: Math.max(0, p.launch.at - Date.now()) } : null,
  };
}

function cleanTids(raw) {
  if (!Array.isArray(raw)) return undefined;
  return raw.slice(0, 3).map((t) => String(t || "").slice(0, 64));
}

function memberName(userId, fallback) {
  const acc = getAccountById(userId);
  if (acc) return String(acc.profile?.nickname || acc.login || userId);
  return String(fallback || "").slice(0, 24) || "Игрок";
}

function newPartyCode() {
  let code;
  do code = `D${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  while (parties.has(code));
  return code;
}

function leaveParty(p) {
  const party = p.partyCode && parties.get(p.partyCode);
  p.partyCode = null;
  if (!party) return;
  party.members = party.members.filter((m) => m.userId !== p.userId);
  const humans = party.members.filter((m) => !m.bot);
  if (!humans.length) {
    parties.delete(party.code);
    return;
  }
  if (party.hostId === p.userId) party.hostId = humans[0].userId;
  if (party.seats === POHODY_SEATS) for (const m of humans) m.ready = false;
}

function createParty(p, body, seats) {
  const code = newPartyCode();
  const party = {
    code,
    hostId: p.userId,
    kind: "dungeon",
    dungeonId: "scarlet",
    raidId: "",
    path: "short",
    fork: "left",
    seats,
    bots: Array.from({ length: seats }, () => false),
    members: [
      {
        userId: p.userId,
        name: memberName(p.userId, body.name || "Хост"),
        ready: seats !== POHODY_SEATS,
        slot: 0,
        tids: cleanTids(body.tids),
      },
    ],
  };
  applyPartyConfig(party, body);
  parties.set(code, party);
  p.partyCode = code;
  return code;
}

function resetPohodyReady(party) {
  if (party.seats === POHODY_SEATS) for (const m of party.members) m.ready = false;
}

function applyPartyConfig(party, body) {
  if (body.kind === "raid" || body.kind === "dungeon") party.kind = body.kind;
  if (body.dungeonId) party.dungeonId = String(body.dungeonId).slice(0, 40);
  if (body.raidId) party.raidId = String(body.raidId).slice(0, 40);
  if (body.path) party.path = body.path === "long" ? "long" : "short";
  if (body.fork) party.fork = body.fork === "right" ? "right" : "left";
}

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

/**
 * @param {import('node:http').IncomingMessage} req
 * @param {import('node:http').ServerResponse} res
 * @param {(res, code, body, headers?) => void} send
 * @param {string} repoRoot
 * @returns {Promise<boolean>} true if handled
 */
export async function handleDungeonDevApi(req, res, send, repoRoot) {
  const u = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  if (!u.pathname.startsWith("/api/dev/dungeon")) return false;

  const json = (code, body) =>
    send(res, code, body, { "Content-Type": "application/json; charset=utf-8" });

  const me = accountForRequest(req);
  /** Real accounts need their own session token; guest ids keep the in-memory pool. */
  const denyFor = (id) => {
    const acc = getAccountById(id);
    if (!acc) return null;
    if (!me) return [401, "auth_required"];
    return me.userId === acc.userId ? null : [403, "forbidden"];
  };

  if (u.pathname === "/api/dev/dungeon/catalog" && req.method === "GET") {
    try {
      json(200, loadCatalog(repoRoot));
    } catch (err) {
      json(500, { error: String(err?.message || err) });
    }
    return true;
  }

  if (u.pathname === "/api/dev/dungeon/leaderboard" && req.method === "GET") {
    const rows = [...players.values()]
      .map((p) => ({ p, acc: getAccountById(p.userId) }))
      .filter(({ p, acc }) => acc && p.runs > 0)
      .map(({ p, acc }) => ({
        userId: acc.userId,
        name: acc.profile?.nickname || acc.login,
        runs: p.runs,
        firstClears: Object.values(p.firstClear).filter(Boolean).length,
      }))
      .sort((a, b) => b.runs - a.runs || b.firstClears - a.firstClears || a.name.localeCompare(b.name))
      .slice(0, 100)
      .map((r, i) => ({ rank: i + 1, ...r }));
    json(200, { ok: true, leaderboard: rows, dungeons: Object.keys(KEY_COST).length });
    return true;
  }

  if (u.pathname === "/api/dev/dungeon/state" && req.method === "GET") {
    const userId = u.searchParams.get("userId") || "local_smoke";
    const deny = denyFor(userId);
    if (deny) return json(deny[0], { error: deny[1] }), true;
    const p = ensurePlayer(userId);
    json(200, {
      stub: true,
      userId: p.userId,
      fish: walletFish(p),
      keys: p.keys,
      firstClear: p.firstClear,
      rares: p.rares,
      mats: p.mats,
      runs: p.runs,
      partyCode: p.partyCode,
      party: p.partyCode ? partySnapshot(p.partyCode) : null,
      keyCosts: KEY_COST,
    });
    return true;
  }

  if (u.pathname === "/api/dev/dungeon/keys/buy" && req.method === "POST") {
    const body = await readBody(req);
    const deny = denyFor(body.userId);
    if (deny) return json(deny[0], { error: deny[1] }), true;
    const p = ensurePlayer(body.userId);
    const dungeonId = String(body.dungeonId || "");
    const cost = KEY_COST[dungeonId];
    if (!cost) {
      json(400, { error: "unknown_dungeon" });
      return true;
    }
    const fish = walletFish(p);
    if (fish < cost) {
      json(400, { error: "insufficient_fish", need: cost, fish });
      return true;
    }
    setWalletFish(p, fish - cost);
    p.keys[dungeonId] = Number(p.keys[dungeonId] || 0) + 1;
    json(200, { ok: true, keys: p.keys, fish: fish - cost });
    return true;
  }

  if (u.pathname === "/api/dev/dungeon/keys/spend" && req.method === "POST") {
    const body = await readBody(req);
    const deny = denyFor(body.userId);
    if (deny) return json(deny[0], { error: deny[1] }), true;
    const p = ensurePlayer(body.userId);
    const dungeonId = String(body.dungeonId || "");
    if (!(dungeonId in KEY_COST)) {
      json(400, { error: "unknown_dungeon" });
      return true;
    }
    if (Number(p.keys[dungeonId] || 0) < 1) {
      json(400, { error: "no_key" });
      return true;
    }
    p.keys[dungeonId] -= 1;
    p.pendingRuns[dungeonId] = Number(p.pendingRuns[dungeonId] || 0) + 1;
    json(200, { ok: true, keys: p.keys });
    return true;
  }

  if (u.pathname === "/api/dev/dungeon/clear" && req.method === "POST") {
    const body = await readBody(req);
    const deny = denyFor(body.userId);
    if (deny) return json(deny[0], { error: deny[1] }), true;
    const p = ensurePlayer(body.userId);
    const dungeonId = String(body.dungeonId || "");
    const rareId = body.rareId ? String(body.rareId) : null;
    if (getAccountById(p.userId)) {
      if (Number(p.pendingRuns[dungeonId] || 0) < 1) {
        json(409, { error: "no_active_run" });
        return true;
      }
      p.pendingRuns[dungeonId] -= 1;
    }
    const first = !p.firstClear[dungeonId];
    if (first) p.firstClear[dungeonId] = true;
    p.runs += 1;
    if (rareId) p.rares.push(rareId);
    if (Array.isArray(body.mats)) {
      for (const m of body.mats) p.mats[m] = Number(p.mats[m] || 0) + 1;
    }
    if (typeof body.fish === "number" && body.fish > 0) {
      setWalletFish(p, walletFish(p) + Math.min(body.fish, CLEAR_FISH_MAX));
    }
    json(200, { ok: true, firstClear: first, state: { keys: p.keys, rares: p.rares, runs: p.runs, fish: walletFish(p), firstClear: p.firstClear } });
    return true;
  }

  if (u.pathname === "/api/dev/dungeon/party/create" && req.method === "POST") {
    const body = await readBody(req);
    const deny = denyFor(body.userId);
    if (deny) return json(deny[0], { error: deny[1] }), true;
    const p = ensurePlayer(body.userId);
    leaveParty(p);
    const code = createParty(p, body, Number(body.seats) === POHODY_SEATS ? POHODY_SEATS : LEGACY_SEATS);
    json(200, { ok: true, party: partySnapshot(code) });
    return true;
  }

  if (u.pathname === "/api/dev/dungeon/party/join" && req.method === "POST") {
    const body = await readBody(req);
    const deny = denyFor(body.userId);
    if (deny) return json(deny[0], { error: deny[1] }), true;
    const p = ensurePlayer(body.userId);
    const code = String(body.code || "").trim().toUpperCase();
    const party = parties.get(code);
    if (!party) {
      json(404, { error: "party_not_found" });
      return true;
    }
    if (!party.members.some((m) => m.userId === p.userId)) {
      const taken = new Set(party.members.map((m) => m.slot));
      const slot = Array.from({ length: party.seats }, (_, i) => i).find((i) => !taken.has(i));
      if (slot == null) {
        json(400, { error: "party_full" });
        return true;
      }
      leaveParty(p);
      party.bots[slot] = false;
      party.members.push({
        userId: p.userId,
        name: memberName(p.userId, body.name || `Игрок ${slot + 1}`),
        ready: false,
        slot,
        tids: cleanTids(body.tids),
      });
      resetPohodyReady(party);
    }
    p.partyCode = code;
    json(200, { ok: true, party: partySnapshot(code) });
    return true;
  }

  if (u.pathname === "/api/dev/dungeon/party/leave" && req.method === "POST") {
    const body = await readBody(req);
    const deny = denyFor(body.userId);
    if (deny) return json(deny[0], { error: deny[1] }), true;
    leaveParty(ensurePlayer(body.userId));
    json(200, { ok: true });
    return true;
  }

  if (
    (u.pathname === "/api/dev/dungeon/party/update" || u.pathname === "/api/dev/dungeon/party/bots") &&
    req.method === "POST"
  ) {
    const body = await readBody(req);
    const deny = denyFor(body.userId);
    if (deny) return json(deny[0], { error: deny[1] }), true;
    const p = ensurePlayer(body.userId);
    const party = p.partyCode && parties.get(p.partyCode);
    if (!party) return json(404, { error: "party_not_found" }), true;
    if (party.hostId !== p.userId) return json(403, { error: "host_only" }), true;
    if (u.pathname.endsWith("/bots")) {
      const slot = Number(body.slot);
      if (!(slot >= 0 && slot < party.seats)) return json(400, { error: "bad_slot" }), true;
      if (party.members.some((m) => m.slot === slot)) return json(409, { error: "seat_taken" }), true;
      party.bots[slot] = body.on !== false;
    } else {
      applyPartyConfig(party, body);
    }
    resetPohodyReady(party);
    json(200, { ok: true, party: partySnapshot(party.code) });
    return true;
  }

  if (u.pathname === "/api/dev/dungeon/party/ready" && req.method === "POST") {
    const body = await readBody(req);
    const deny = denyFor(body.userId);
    if (deny) return json(deny[0], { error: deny[1] }), true;
    const p = ensurePlayer(body.userId);
    const code = p.partyCode || String(body.code || "").toUpperCase();
    const party = parties.get(code);
    if (!party) {
      json(404, { error: "party_not_found" });
      return true;
    }
    const m = party.members.find((x) => x.userId === p.userId);
    if (!m) {
      json(400, { error: "not_in_party" });
      return true;
    }
    m.ready = body.ready !== false;
    const tids = cleanTids(body.tids);
    if (tids) m.tids = tids;
    if (party.hostId === p.userId) applyPartyConfig(party, body);
    if (party.seats === POHODY_SEATS && partyCanStart(party)) {
      party.launch = { seq: (party.launch?.seq || 0) + 1, at: Date.now() + POHODY_LAUNCH_MS };
      resetPohodyReady(party);
    }
    json(200, { ok: true, party: partySnapshot(code) });
    return true;
  }

  if (u.pathname === "/api/dev/dungeon/party/fill-bots" && req.method === "POST") {
    const body = await readBody(req);
    const deny = denyFor(body.userId);
    if (deny) return json(deny[0], { error: deny[1] }), true;
    const p = ensurePlayer(body.userId);
    let code = p.partyCode;
    if (!code || !parties.has(code)) code = createParty(p, { ...body, name: body.name || "Вы" }, LEGACY_SEATS);
    const party = parties.get(code);
    const bots = ["Бот·Танк", "Бот·DPS", "Бот·Хил"];
    while (party.members.length < 4) {
      const i = party.members.length;
      party.members.push({
        userId: `bot_${code}_${i}`,
        name: bots[i - 1] || `Бот ${i}`,
        ready: true,
        slot: i,
        bot: true,
      });
    }
    json(200, { ok: true, party: partySnapshot(code) });
    return true;
  }

  if (u.pathname === "/api/dev/dungeon/party" && req.method === "GET") {
    const code = String(u.searchParams.get("code") || "").toUpperCase();
    const snap = partySnapshot(code);
    if (!snap) {
      json(404, { error: "party_not_found" });
      return true;
    }
    json(200, { ok: true, party: snap });
    return true;
  }

  json(404, { error: "unknown_dungeon_route", path: u.pathname });
  return true;
}
