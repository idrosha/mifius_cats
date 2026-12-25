/**
 * Dev SoT for guilds (file store): list, create, apply/review, leave, kick, leader, disband, guild chat.
 * Every mutating call acts as the session-token owner; membership is one guild per player.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { accountForRequest, getAccountById } from "./accounts-dev-api.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STORE_PATH = path.join(__dirname, "data", "guilds.json");

export const GUILD_MEMBER_CAP = 30;
const GUILD_NAME_RE = /^[\p{L}\p{N}_. '-]{3,24}$/u;
const CHAT_MAX_LEN = 500;
const CHAT_KEEP = 300;
const LIST_SIZE = 50;

/** @type {{ guilds: Record<string, any> } | null} */
let store = null;

function loadStore() {
  if (store) return store;
  try {
    if (fs.existsSync(STORE_PATH)) {
      store = JSON.parse(fs.readFileSync(STORE_PATH, "utf8"));
      if (!store.guilds) store.guilds = {};
      return store;
    }
  } catch (err) {
    console.warn("guilds load fail:", err?.message || err);
  }
  store = { guilds: {} };
  return store;
}

function saveStore() {
  fs.mkdirSync(path.dirname(STORE_PATH), { recursive: true });
  const tmp = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(store, null, 2), "utf8");
  fs.renameSync(tmp, STORE_PATH);
}

/** Set by server.mjs so a guild join can require a live invite without a circular import. */
let guildInviteCheck = () => null;
export function setGuildInviteCheck(fn) {
  guildInviteCheck = typeof fn === "function" ? fn : () => null;
}

export function guildOf(userId) {
  for (const g of Object.values(loadStore().guilds)) {
    if (g.members.includes(userId)) return g;
  }
  return null;
}

function memberRow(userId, g) {
  const acc = getAccountById(userId);
  return {
    id: userId,
    name: acc?.profile?.nickname || acc?.login || userId,
    rating: Number(acc?.profile?.mmr) || 1200,
    leader: g.leaderId === userId,
  };
}

function guildScore(g) {
  return g.members.reduce((sum, id) => sum + (Number(getAccountById(id)?.profile?.mmr) || 1200), 0);
}

function guildDetail(g, me) {
  const isLeader = g.leaderId === me.userId;
  return {
    id: g.id,
    name: g.name,
    leaderId: g.leaderId,
    createdAt: g.createdAt,
    score: guildScore(g),
    members: g.members.map((id) => memberRow(id, g)),
    applications: isLeader ? g.applications.map((id) => ({ ...memberRow(id, g), leader: false })) : [],
  };
}

function guildList(me) {
  const mine = guildOf(me.userId);
  return Object.values(loadStore().guilds)
    .map((g) => ({
      id: g.id,
      name: g.name,
      score: guildScore(g),
      members: g.members.length,
      cap: GUILD_MEMBER_CAP,
      mine: mine?.id === g.id,
      applied: g.applications.includes(me.userId),
    }))
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
    .slice(0, LIST_SIZE)
    .map((g, i) => ({ ...g, rank: i + 1 }));
}

function dropApplications(userId) {
  for (const g of Object.values(loadStore().guilds)) {
    g.applications = g.applications.filter((id) => id !== userId);
  }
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
 * @returns {Promise<boolean>} true if handled
 */
export async function handleGuildsDevApi(req, res, send) {
  const u = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  if (!u.pathname.startsWith("/api/dev/guild")) return false;

  const json = (code, body) =>
    send(res, code, body, { "Content-Type": "application/json; charset=utf-8" });

  const me = accountForRequest(req);
  if (!me) return json(401, { ok: false, error: "auth_required" }), true;
  const s = loadStore();
  const mine = guildOf(me.userId);

  if (u.pathname === "/api/dev/guilds" && req.method === "GET") {
    return json(200, { ok: true, guilds: guildList(me), mineId: mine?.id || null }), true;
  }

  if (u.pathname === "/api/dev/guild/mine" && req.method === "GET") {
    return json(200, { ok: true, guild: mine ? guildDetail(mine, me) : null }), true;
  }

  if (u.pathname === "/api/dev/guild/chat" && req.method === "GET") {
    if (!mine) return json(403, { ok: false, error: "not_in_guild" }), true;
    return json(200, { ok: true, channel: "guild", guildId: mine.id, messages: mine.chat.slice(-200) }), true;
  }

  if (req.method !== "POST") return false;
  const body = await readBody(req);

  if (u.pathname === "/api/dev/guild/create") {
    if (mine) return json(409, { ok: false, error: "already_in_guild" }), true;
    const name = String(body.name || "").trim().replace(/\s+/g, " ");
    if (!GUILD_NAME_RE.test(name)) return json(400, { ok: false, error: "bad_name" }), true;
    const low = name.toLowerCase();
    if (Object.values(s.guilds).some((g) => g.name.toLowerCase() === low)) {
      return json(409, { ok: false, error: "name_taken" }), true;
    }
    const id = `g_${crypto.randomBytes(5).toString("hex")}`;
    s.guilds[id] = { id, name, leaderId: me.userId, members: [me.userId], applications: [], chat: [], createdAt: Date.now() };
    dropApplications(me.userId);
    saveStore();
    return json(200, { ok: true, guild: guildDetail(s.guilds[id], me) }), true;
  }

  if (u.pathname === "/api/dev/guild/join-invite") {
    if (mine) return json(409, { ok: false, error: "already_in_guild" }), true;
    const g = s.guilds[String(body.guildId || "")];
    if (!g) return json(404, { ok: false, error: "unknown_guild" }), true;
    if (g.members.length >= GUILD_MEMBER_CAP) return json(409, { ok: false, error: "guild_full" }), true;
    if (!guildInviteCheck(me.userId, g.id)) return json(403, { ok: false, error: "no_invite" }), true;
    g.applications = g.applications.filter((id) => id !== me.userId);
    g.members.push(me.userId);
    dropApplications(me.userId);
    saveStore();
    return json(200, { ok: true, guild: guildDetail(g, me) }), true;
  }

  if (u.pathname === "/api/dev/guild/apply") {
    if (mine) return json(409, { ok: false, error: "already_in_guild" }), true;
    const g = s.guilds[String(body.guildId || "")];
    if (!g) return json(404, { ok: false, error: "unknown_guild" }), true;
    if (g.members.length >= GUILD_MEMBER_CAP) return json(409, { ok: false, error: "guild_full" }), true;
    if (g.applications.includes(me.userId)) return json(409, { ok: false, error: "already_applied" }), true;
    g.applications.push(me.userId);
    saveStore();
    return json(200, { ok: true, guildId: g.id }), true;
  }

  if (u.pathname === "/api/dev/guild/chat") {
    if (!mine) return json(403, { ok: false, error: "not_in_guild" }), true;
    const text = String(body.text || "").trim();
    if (!text) return json(400, { ok: false, error: "empty_text" }), true;
    if (text.length > CHAT_MAX_LEN) return json(400, { ok: false, error: "too_long" }), true;
    const msg = {
      id: `gm_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`,
      from: me.login,
      fromId: me.userId,
      fromName: me.profile?.nickname || me.login,
      text,
      ts: Date.now(),
    };
    mine.chat.push(msg);
    if (mine.chat.length > CHAT_KEEP) mine.chat = mine.chat.slice(-CHAT_KEEP);
    saveStore();
    return json(200, { ok: true, channel: "guild", message: msg }), true;
  }

  if (!mine) return json(403, { ok: false, error: "not_in_guild" }), true;

  if (u.pathname === "/api/dev/guild/leave") {
    mine.members = mine.members.filter((id) => id !== me.userId);
    if (!mine.members.length) {
      delete s.guilds[mine.id];
    } else if (mine.leaderId === me.userId) {
      mine.leaderId = mine.members[0];
    }
    saveStore();
    return json(200, { ok: true }), true;
  }

  if (mine.leaderId !== me.userId) return json(403, { ok: false, error: "leader_only" }), true;
  const target = String(body.target || "").trim();

  if (u.pathname === "/api/dev/guild/disband") {
    delete s.guilds[mine.id];
    saveStore();
    return json(200, { ok: true }), true;
  }

  if (u.pathname === "/api/dev/guild/review") {
    if (!mine.applications.includes(target)) return json(404, { ok: false, error: "no_application" }), true;
    mine.applications = mine.applications.filter((id) => id !== target);
    if (body.accept) {
      if (guildOf(target)) {
        saveStore();
        return json(409, { ok: false, error: "already_in_guild" }), true;
      }
      if (mine.members.length >= GUILD_MEMBER_CAP) {
        saveStore();
        return json(409, { ok: false, error: "guild_full" }), true;
      }
      mine.members.push(target);
      dropApplications(target);
    }
    saveStore();
    return json(200, { ok: true, guild: guildDetail(mine, me) }), true;
  }

  if (u.pathname === "/api/dev/guild/kick" || u.pathname === "/api/dev/guild/leader") {
    if (target === me.userId || !mine.members.includes(target)) {
      return json(400, { ok: false, error: "bad_target" }), true;
    }
    if (u.pathname.endsWith("/kick")) mine.members = mine.members.filter((id) => id !== target);
    else mine.leaderId = target;
    saveStore();
    return json(200, { ok: true, guild: guildDetail(mine, me) }), true;
  }

  return false;
}
