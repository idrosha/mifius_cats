/**
 * Friend invites: duel room, expedition lobby, guild. In-memory; each invite lives 10 minutes.
 * Only friends can invite each other. The target polls GET /api/dev/invites.
 */
import crypto from "node:crypto";
import { accountForRequest, areFriends, getAccountById } from "./accounts-dev-api.mjs";

const INVITE_TTL_MS = 10 * 60 * 1000;
const KINDS = new Set(["duel", "party", "guild"]);

/** @type {Map<string, any>} */
const invites = new Map();

function prune() {
  const now = Date.now();
  for (const [id, inv] of invites) {
    if (now - inv.createdAt > INVITE_TTL_MS) invites.delete(id);
  }
}

function publicInvite(inv) {
  return {
    id: inv.id,
    kind: inv.kind,
    from: inv.from,
    fromName: inv.fromName,
    code: inv.code || "",
    guildId: inv.guildId || "",
    guildName: inv.guildName || "",
    createdAt: inv.createdAt,
  };
}

export function takeGuildInvite(userId, guildId) {
  prune();
  for (const [id, inv] of invites) {
    if (inv.to === userId && inv.kind === "guild" && inv.guildId === guildId) {
      invites.delete(id);
      return inv;
    }
  }
  return null;
}

export function dropInvitesFor(userId, kind) {
  for (const [id, inv] of invites) {
    if (inv.to === userId && (!kind || inv.kind === kind)) invites.delete(id);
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
 * @param {(userId: string) => { id: string, name: string, leaderId: string } | null} guildOf
 * @returns {Promise<boolean>}
 */
export async function handleInvitesDevApi(req, res, send, guildOf) {
  const u = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  if (!u.pathname.startsWith("/api/dev/invite")) return false;

  const json = (code, body) =>
    send(res, code, body, { "Content-Type": "application/json; charset=utf-8" });
  const me = accountForRequest(req);
  if (!me) return json(401, { ok: false, error: "auth_required" }), true;
  prune();

  if (u.pathname === "/api/dev/invites" && req.method === "GET") {
    const list = [...invites.values()].filter((inv) => inv.to === me.userId).map(publicInvite);
    return json(200, { ok: true, invites: list }), true;
  }

  if (req.method !== "POST") return false;
  const body = await readBody(req);

  if (u.pathname === "/api/dev/invite/dismiss") {
    const inv = invites.get(String(body.id || ""));
    if (inv && (inv.to === me.userId || inv.from === me.userId)) invites.delete(inv.id);
    return json(200, { ok: true }), true;
  }

  if (u.pathname !== "/api/dev/invite") return false;
  const kind = String(body.kind || "");
  if (!KINDS.has(kind)) return json(400, { ok: false, error: "bad_kind" }), true;
  const target = getAccountById(String(body.target || "").trim());
  if (!target) return json(404, { ok: false, error: "unknown_user" }), true;
  if (target.userId === me.userId) return json(400, { ok: false, error: "self_invite" }), true;
  if (!areFriends(me, target)) return json(403, { ok: false, error: "not_friends" }), true;

  const code = String(body.code || "").trim().toUpperCase().slice(0, 8);
  if ((kind === "duel" || kind === "party") && !/^[A-Z0-9]{4,8}$/.test(code)) {
    return json(400, { ok: false, error: "code_required" }), true;
  }
  let guildId = "";
  let guildName = "";
  if (kind === "guild") {
    const g = typeof guildOf === "function" ? guildOf(me.userId) : null;
    if (!g) return json(403, { ok: false, error: "not_in_guild" }), true;
    if (g.leaderId !== me.userId) return json(403, { ok: false, error: "leader_only" }), true;
    guildId = g.id;
    guildName = g.name;
  }

  for (const [id, inv] of invites) {
    if (inv.from === me.userId && inv.to === target.userId && inv.kind === kind) invites.delete(id);
  }
  const inv = {
    id: `inv_${crypto.randomBytes(6).toString("hex")}`,
    kind,
    from: me.userId,
    fromName: me.profile?.nickname || me.login,
    to: target.userId,
    code,
    guildId,
    guildName,
    createdAt: Date.now(),
  };
  invites.set(inv.id, inv);
  return json(200, { ok: true, invite: publicInvite(inv) }), true;
}
