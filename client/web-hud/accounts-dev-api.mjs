/**
 * Soft-launch QA accounts + friends + DM chat (file store).
 * Not Nakama SoT — HUD smoke only. Seeds login1…login4 with equal kits.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, "data");
const STORE_PATH = path.join(DATA_DIR, "qa-accounts.json");

const QA_LOGINS = ["login1", "login2", "login3", "login4"];
const LOGIN_RE = /^[\p{L}\p{N}_.@-]{3,32}$/u;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MIN_PASSWORD = 4;

/** Elven-18 shop commons — user kit = exactly these 18 combat cats. */
export const SHOP_COMMON_COMBAT = [
  { templateId: "shop_tank_fire", role: "tank", element: "fire" },
  { templateId: "shop_tank_water", role: "tank", element: "water" },
  { templateId: "shop_tank_wind", role: "tank", element: "wind" },
  { templateId: "shop_fighter_fire", role: "fighter", element: "fire" },
  { templateId: "shop_fighter_water", role: "fighter", element: "water" },
  { templateId: "shop_fighter_wind", role: "fighter", element: "wind" },
  { templateId: "shop_assassin_fire", role: "assassin", element: "fire" },
  { templateId: "shop_assassin_water", role: "assassin", element: "water" },
  { templateId: "shop_assassin_wind", role: "assassin", element: "wind" },
  { templateId: "shop_ranger_fire", role: "ranger", element: "fire" },
  { templateId: "shop_ranger_water", role: "ranger", element: "water" },
  { templateId: "shop_ranger_wind", role: "ranger", element: "wind" },
  { templateId: "shop_mage_fire", role: "mage", element: "fire" },
  { templateId: "shop_mage_water", role: "mage", element: "water" },
  { templateId: "shop_mage_wind", role: "mage", element: "wind" },
  { templateId: "shop_support_fire", role: "support", element: "fire" },
  { templateId: "shop_support_water", role: "support", element: "water" },
  { templateId: "shop_support_wind", role: "support", element: "wind" },
];

/** D-172: one of each battle-tray potion (life · energy · cleanse). */
const STARTER_POTION_IDS = ["potion_heal", "potion_energy", "potion_cleanse"];
const STARTER_FISH = 300;
const STARTER_ROLES = ["tank", "fighter", "support"];
const STARTER_ELEMENTS = ["fire", "water", "wind"];

/** D-172: common tank + fighter + support, each a different element in random order. */
export function rollStarterTrio(randomInt = crypto.randomInt) {
  const elements = STARTER_ELEMENTS.slice();
  for (let i = elements.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [elements[i], elements[j]] = [elements[j], elements[i]];
  }
  return STARTER_ROLES.map((role, i) =>
    SHOP_COMMON_COMBAT.find((c) => c.role === role && c.element === elements[i]),
  );
}

function utcDayString(now = Date.now()) {
  return new Date(now).toISOString().slice(0, 10);
}

/**
 * §5.1 starter grant for registration (D-172):
 * common tank + fighter + support of three different elements, preset tank→fighter→support,
 * potions heal/energy/cleanse ×1, 3 PvE bowls / 5 PvP tickets, 300 gold (fish), no scrap, 0 yarn.
 */
export function buildMvpStarterProfile(userId, login = userId, { randomInt } = {}) {
  const starters = rollStarterTrio(randomInt);
  const cats = starters.map((c, i) => ({
    catId: `${userId}_c${i + 1}`,
    templateId: c.templateId,
    role: c.role,
    element: c.element,
    level: 1,
    xp: 0,
    rarity: "common",
    origin: "starter",
    pendantId: "",
    bowByPart: {},
  }));
  // Visual collection preset L→R: rear(support), mid(fighter), front(tank) → sim [tank, fighter, support]
  const presetIds = [cats[2].catId, cats[1].catId, cats[0].catId];
  return {
    userId,
    login,
    fish: STARTER_FISH,
    yarn: 0,
    scrap: 0,
    medals: 0,
    bowls: 3,
    pvpTickets: 5,
    jarKey: 0,
    cats,
    presets: [{ name: "Стартовый 3v3", catIds: presetIds }],
    potions: STARTER_POTION_IDS.map((potionId) => ({ potionId, count: 1 })),
    equalDecks: false,
    gear: null,
    qaFullKit: false,
    mvpBetaStarter: true,
    passActiveUntil: 0,
    passOwned: false,
    passLevel: 1,
    passXp: 0,
    passClaimed: {},
    passFinaleClaimedSeason: "",
    lastRefillUtcDate: utcDayString(),
    tutorialDone: false,
    linkedEmail: "",
    mmr: 1200,
    rankedWins: 0,
    rankedLosses: 0,
    dailyQuestDay: utcDayString(),
    dailyQuests: {},
    replays: [],
  };
}

export function ensureMvpFields(acc) {
  if (!acc || !acc.profile) return acc;
  const p = acc.profile;
  if (!Number.isFinite(p.mmr)) p.mmr = 1200;
  if (!Number.isFinite(p.rankedWins)) p.rankedWins = 0;
  if (!Number.isFinite(p.rankedLosses)) p.rankedLosses = 0;
  if (!Number.isFinite(p.passActiveUntil)) p.passActiveUntil = 0;
  if (typeof p.passOwned !== "boolean") p.passOwned = p.passActiveUntil > Date.now();
  if (!Number.isFinite(p.passLevel) || p.passLevel < 1) p.passLevel = 1;
  if (!Number.isFinite(p.passXp) || p.passXp < 0) p.passXp = 0;
  if (!p.passClaimed || typeof p.passClaimed !== "object") p.passClaimed = {};
  if (typeof p.passFinaleClaimedSeason !== "string") p.passFinaleClaimedSeason = "";
  if (typeof p.tutorialDone !== "boolean") p.tutorialDone = !!p.qaFullKit;
  if (typeof p.linkedEmail !== "string") p.linkedEmail = acc.linkedEmail || "";
  if (!p.dailyQuests || typeof p.dailyQuests !== "object") p.dailyQuests = {};
  if (typeof p.dailyQuestDay !== "string") p.dailyQuestDay = utcDayString();
  if (!Array.isArray(p.replays)) p.replays = [];
  if (!p.shopItems || typeof p.shopItems !== "object" || Array.isArray(p.shopItems)) p.shopItems = {};
  if (typeof p.lastRefillUtcDate !== "string") p.lastRefillUtcDate = utcDayString();
  for (const c of p.cats || []) {
    if (!Number.isFinite(c.level) || c.level < 1) c.level = 1;
    if (!Number.isFinite(c.xp) || c.xp < 0) c.xp = 0;
  }
  return acc;
}

export function getAccountById(loginOrId) {
  const key = String(loginOrId || "").trim();
  if (!key) return null;
  const s = loadStore();
  if (s.accounts[key]) return ensureMvpFields(s.accounts[key]);
  for (const acc of Object.values(s.accounts)) {
    if (acc?.userId === key) return ensureMvpFields(acc);
  }
  return null;
}

export function findAccountByEmail(email) {
  const norm = String(email || "").trim().toLowerCase();
  if (!norm || !norm.includes("@")) return null;
  const s = loadStore();
  for (const acc of Object.values(s.accounts)) {
    const bound = String(acc?.linkedEmail || acc?.profile?.linkedEmail || "").trim().toLowerCase();
    if (bound && bound === norm) return ensureMvpFields(acc);
  }
  return null;
}

export function listAllAccounts() {
  const s = loadStore();
  return Object.values(s.accounts).map((acc) => ensureMvpFields(acc));
}

export function saveAccountsStore() {
  saveStore();
}

const MAX_SESSION_TOKENS = 8;

function issueSessionToken(acc) {
  const token = crypto.randomBytes(24).toString("hex");
  acc.sessionTokens = [token, ...(acc.sessionTokens || [])].slice(0, MAX_SESSION_TOKENS);
  LAST_SEEN.set(acc.userId, Date.now());
  saveStore();
  return token;
}

export function bearerToken(req) {
  const h = String(req.headers?.authorization || "");
  if (/^bearer\s+/i.test(h)) return h.replace(/^bearer\s+/i, "").trim();
  return String(req.headers?.["x-mythfel-token"] || "").trim();
}

/** userId → last authenticated request time. In-memory: a restart marks everyone offline until they return. */
const LAST_SEEN = new Map();
const ONLINE_WINDOW_MS = 90 * 1000;

export function isAccountOnline(userId) {
  const t = LAST_SEEN.get(String(userId || ""));
  return !!t && Date.now() - t < ONLINE_WINDOW_MS;
}

export function areFriends(a, b) {
  if (!a || !b) return false;
  const left = typeof a === "string" ? getAccountById(a) : a;
  const right = typeof b === "string" ? getAccountById(b) : b;
  if (!left || !right) return false;
  return (left.friends || []).includes(right.login) || (right.friends || []).includes(left.login);
}

/** Account owning the request's session token, or null. */
export function accountForRequest(req) {
  const token = bearerToken(req);
  if (!token) return null;
  const s = loadStore();
  for (const acc of Object.values(s.accounts)) {
    if ((acc?.sessionTokens || []).includes(token)) {
      LAST_SEEN.set(acc.userId, Date.now());
      return ensureMvpFields(acc);
    }
  }
  return null;
}

function isSameAccount(acc, claimed) {
  const id = String(claimed || "").trim();
  return !!acc && !!id && (acc.login === id || acc.userId === id);
}

const BATTLE_POTIONS = [
  { potionId: "potion_heal", count: 999 },
  { potionId: "potion_energy", count: 999 },
  { potionId: "potion_cleanse", count: 999 },
];

/** @type {{ accounts: Record<string, any>, dms: Record<string, any[]>, global: any[] } | null} */
let store = null;

function emptyStore() {
  return { accounts: {}, dms: {}, global: [] };
}

function loadStore() {
  if (store) return store;
  try {
    if (fs.existsSync(STORE_PATH)) {
      store = JSON.parse(fs.readFileSync(STORE_PATH, "utf8"));
      if (!store.accounts) store.accounts = {};
      if (!store.dms) store.dms = {};
      if (!Array.isArray(store.global)) store.global = [];
      return store;
    }
  } catch (err) {
    console.warn("qa-accounts load fail:", err?.message || err);
  }
  store = emptyStore();
  return store;
}

function saveStore() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(store, null, 2), "utf8");
  fs.renameSync(tmp, STORE_PATH);
}

function dmKey(a, b) {
  return [String(a), String(b)].sort().join(":");
}

/** QA start trio — buy the rest in shop (D-087). */
const QA_START_TRIO = [
  { templateId: "shop_tank_fire", role: "tank", element: "fire" },
  { templateId: "shop_fighter_fire", role: "fighter", element: "fire" },
  { templateId: "shop_support_water", role: "support", element: "water" },
];
const QA_KIT_V = 4;
/** QA trio starts at R8 so breeding and dungeon/raid gates can be tested (D-173). */
const QA_START_RANK = 8;

function buildQaProfile(login) {
  const userId = login;
  const cats = QA_START_TRIO.map((c, i) => ({
    catId: `${userId}_c${i + 1}`,
    templateId: c.templateId,
    role: c.role,
    element: c.element,
    level: QA_START_RANK,
    xp: 0,
    rarity: "common",
    origin: "shop",
    pendantId: "",
    bowByPart: {},
  }));
  // Visual L→R: support · fighter · tank → sim [tank, fighter, support]
  const presetIds = [cats[2].catId, cats[1].catId, cats[0].catId];
  return {
    userId,
    login,
    fish: 9999,
    yarn: 500,
    scrap: 200,
    medals: 0,
    bowls: 3,
    pvpTickets: 5,
    jarKey: 0,
    cats,
    presets: [{ name: "Стартовый 3v3", catIds: presetIds }],
    potions: BATTLE_POTIONS.map((p) => ({ ...p })),
    equalDecks: true,
    gear: null,
    qaFullKit: true,
    qaStartTrio: true,
    qaKitV: QA_KIT_V,
    softLaunchTestRoster: false,
    shopCommonGranted: QA_START_TRIO.length,
    passActiveUntil: 0,
    passOwned: false,
    lastRefillUtcDate: utcDayString(),
  };
}

/** Migrate stored QA kits to trio + fish/energy without wiping friends. */
export function refreshQaKitIfNeeded(acc) {
  if (!acc?.profile || !QA_LOGINS.includes(acc.login)) return acc;
  const p = acc.profile;
  if (Number(p.qaKitV) === QA_KIT_V && p.qaStartTrio) {
    if ((p.fish || 0) < 9999) p.fish = 9999;
    return ensureMvpFields(acc);
  }
  const keepPass = {
    passActiveUntil: p.passActiveUntil || 0,
    passOwned: !!p.passOwned,
    passLevel: p.passLevel || 1,
    passXp: p.passXp || 0,
    passClaimed: p.passClaimed || {},
  };
  acc.profile = { ...buildQaProfile(acc.login), ...keepPass };
  return ensureMvpFields(acc);
}

function ensureQaAccount(login, { reset = false } = {}) {
  const s = loadStore();
  const id = String(login);
  if (!s.accounts[id]) {
    s.accounts[id] = {
      login: id,
      password: id,
      userId: id,
      profile: buildQaProfile(id),
      friends: [],
      createdAt: Date.now(),
    };
  } else if (reset) {
    s.accounts[id].profile = buildQaProfile(id);
    s.accounts[id].password = id;
  } else {
    refreshQaKitIfNeeded(s.accounts[id]);
  }
  return s.accounts[id];
}

/** Mutual friends among QA_LOGINS (does not wipe DMs). */
export function linkQaFriends() {
  const s = loadStore();
  for (const login of QA_LOGINS) ensureQaAccount(login);
  for (const a of QA_LOGINS) {
    if (!Array.isArray(s.accounts[a].friends)) s.accounts[a].friends = [];
    for (const b of QA_LOGINS) {
      if (a === b) continue;
      if (!s.accounts[a].friends.includes(b)) s.accounts[a].friends.push(b);
    }
  }
  saveStore();
  return {
    ok: true,
    linked: QA_LOGINS.slice(),
    friends: Object.fromEntries(
      QA_LOGINS.map((login) => [login, [...(s.accounts[login].friends || [])]]),
    ),
  };
}

function friendRowsFor(login) {
  const s = loadStore();
  const acc = s.accounts[login];
  if (!acc) return [];
  return (acc.friends || []).map((fid) => {
    const f = s.accounts[fid];
    return {
      login: fid,
      userId: f?.userId || fid,
      nickname: f?.profile?.nickname || "",
      avatarIdx: f?.profile?.avatarIdx ?? 0,
      online: isAccountOnline(f?.userId || fid),
      cats: (f?.profile?.cats || []).length,
    };
  });
}

/** Create missing login1–4 + mutual friends. `reset` = equal kits again + wipe QA DMs/global chat. */
export function seedQaAccounts({ reset = false } = {}) {
  const s = loadStore();
  for (const login of QA_LOGINS) ensureQaAccount(login, { reset });
  linkQaFriends();
  if (reset) {
    for (let i = 0; i < QA_LOGINS.length; i++) {
      for (let j = i + 1; j < QA_LOGINS.length; j++) {
        s.dms[dmKey(QA_LOGINS[i], QA_LOGINS[j])] = [];
      }
    }
    s.global = [];
  }
  saveStore();
  return {
    ok: true,
    seeded: QA_LOGINS.slice(),
    catsEach: QA_START_TRIO.length,
    potions: BATTLE_POTIONS,
    friendsPairs: (QA_LOGINS.length * (QA_LOGINS.length - 1)) / 2,
    friends: Object.fromEntries(
      QA_LOGINS.map((login) => [login, [...(s.accounts[login].friends || [])]]),
    ),
  };
}

/**
 * Telegram Mini App login. The caller MUST verify Telegram initData first
 * (telegram-auth.mjs). Account id = `tg_<telegramId>`. The password is random
 * and unknown to anyone, so the plain /api/dev/login form cannot take over a TG account.
 */
export function loginTelegramAccount({ tgId, firstName = "" }) {
  const login = `tg_${String(tgId)}`;
  const s = loadStore();
  let acc = s.accounts[login];
  if (!acc) {
    const useMvp = process.env.MVP_BETA !== "0";
    acc = {
      login,
      password: crypto.randomBytes(24).toString("hex"),
      userId: login,
      profile: useMvp ? buildMvpStarterProfile(login, login) : buildQaProfile(login),
      friends: [],
      createdAt: Date.now(),
      telegram: { id: String(tgId), firstName: String(firstName).slice(0, 64) },
    };
    s.accounts[login] = acc;
    saveStore();
  }
  ensureMvpFields(acc);
  return {
    ok: true,
    stubAuth: true,
    message: "telegram account",
    login,
    passwordAccepted: true,
    session: { userId: acc.userId, token: issueSessionToken(acc) },
    profile: acc.profile,
    friends: friendRowsFor(login),
  };
}

function publicAccount(acc) {
  if (!acc) return null;
  return {
    login: acc.login,
    userId: acc.userId,
    friends: [...(acc.friends || [])],
    profile: acc.profile,
  };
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
export async function handleAccountsDevApi(req, res, send) {
  const u = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  if (!u.pathname.startsWith("/api/dev/")) return false;

  const json = (code, body) =>
    send(res, code, body, { "Content-Type": "application/json; charset=utf-8" });

  // Seed / reset QA quartet
  if (u.pathname === "/api/dev/accounts/seed" && (req.method === "POST" || req.method === "GET")) {
    return json(200, seedQaAccounts({ reset: true })), true;
  }

  // Link login1–4 as mutual friends without wiping chats
  if (u.pathname === "/api/dev/friends/link-qa" && (req.method === "POST" || req.method === "GET")) {
    return json(200, linkQaFriends()), true;
  }

  if (u.pathname === "/api/dev/accounts" && req.method === "GET") {
    const s = loadStore();
    return (
      json(200, {
        ok: true,
        accounts: Object.keys(s.accounts).map((login) => ({
          login,
          userId: s.accounts[login].userId,
          friends: s.accounts[login].friends || [],
          cats: (s.accounts[login].profile?.cats || []).length,
          potions: s.accounts[login].profile?.potions || [],
        })),
      }),
      true
    );
  }

  // Override stub login when account exists; create free guest otherwise (smoke).
  if (u.pathname === "/api/dev/login" && req.method === "POST") {
    const body = await readBody(req);
    const login = String(body?.login ?? body?.user ?? body?.email ?? "").trim();
    const password = String(body?.password ?? "");
    const register = !!(body?.register || body?.mode === "register");
    const s = loadStore();

    if (!login) {
      return json(400, { ok: false, error: "login_required" }), true;
    }

    let acc = s.accounts[login] || (!register && login.includes("@") ? findAccountByEmail(login) : null);
    if (register) {
      if (acc) return json(409, { ok: false, error: "already_exists" }), true;
      if (!LOGIN_RE.test(login)) return json(400, { ok: false, error: "bad_login" }), true;
      if (password.length < MIN_PASSWORD) return json(400, { ok: false, error: "weak_password" }), true;
      const email = String(body?.email || "").trim().toLowerCase();
      if (email && !EMAIL_RE.test(email)) return json(400, { ok: false, error: "bad_email" }), true;
      if (email && findAccountByEmail(email)) return json(409, { ok: false, error: "email_taken" }), true;
      const safeId = login.replace(/[^\w.-]+/g, "_").slice(0, 48) || `user_${Date.now().toString(36)}`;
      if (Object.values(s.accounts).some((a) => a.userId === safeId)) {
        return json(409, { ok: false, error: "already_exists" }), true;
      }
      const useMvpStarter = body?.starterMode === "mvp" || (process.env.MVP_BETA !== "0" && !QA_LOGINS.includes(login));
      acc = {
        login,
        password,
        userId: safeId,
        profile: useMvpStarter ? buildMvpStarterProfile(safeId, login) : buildQaProfile(safeId),
        friends: [],
        createdAt: Date.now(),
      };
      const linked = email || (login.includes("@") ? login.toLowerCase() : "");
      if (linked) {
        acc.linkedEmail = linked;
        acc.profile.linkedEmail = linked;
      }
      s.accounts[login] = acc;
      saveStore();
    } else if (acc) {
      ensureMvpFields(acc);
      if (QA_LOGINS.includes(login)) refreshQaKitIfNeeded(acc);
      if (String(acc.password) !== password) {
        return json(401, { ok: false, error: "bad_password" }), true;
      }
    } else if (QA_LOGINS.includes(login)) {
      // Auto-heal missing seed
      seedQaAccounts();
      acc = s.accounts[login];
      refreshQaKitIfNeeded(acc);
      if (String(acc.password) !== password) {
        return json(401, { ok: false, error: "bad_password" }), true;
      }
    } else {
      const userId = login.replace(/[^\w.-]+/g, "_").slice(0, 48) || "guest_smoke";
      if (process.env.MVP_BETA !== "0") {
        // Sign-in never creates accounts; new players go through register.
        return json(404, { ok: false, error: "unknown_login" }), true;
      } else {
        const kit = buildQaProfile(userId);
        return (
          json(200, {
            ok: true,
            stubAuth: true,
            message: "ephemeral smoke login — not persisted",
            login,
            passwordAccepted: true,
            session: { userId, token: `stub_${userId}` },
            profile: kit,
            friends: [],
          }),
          true
        );
      }
    }

    ensureMvpFields(acc);
    // Ensure QA quartet stays mutual on every login (no DM wipe).
    if (QA_LOGINS.includes(acc.login)) linkQaFriends();
    return (
      json(200, {
        ok: true,
        stubAuth: true,
        message: "qa account",
        login: acc.login,
        passwordAccepted: true,
        session: { userId: acc.userId, token: issueSessionToken(acc) },
        profile: acc.profile,
        friends: friendRowsFor(acc.login),
      }),
      true
    );
  }

  if (u.pathname === "/api/dev/session" && req.method === "GET") {
    const acc = accountForRequest(req);
    if (!acc) return json(401, { ok: false, error: "auth_required" }), true;
    return json(200, { ok: true, userId: acc.userId, login: acc.login }), true;
  }

  if (u.pathname === "/api/dev/session/logout" && req.method === "POST") {
    const acc = accountForRequest(req);
    if (acc) {
      const token = bearerToken(req);
      acc.sessionTokens = (acc.sessionTokens || []).filter((t) => t !== token);
      saveStore();
    }
    return json(200, { ok: true }), true;
  }

  if (u.pathname === "/api/dev/friends" && req.method === "GET") {
    const me = accountForRequest(req);
    const claimed = String(u.searchParams.get("userId") || u.searchParams.get("login") || me?.login || "").trim();
    if (!me) return json(401, { ok: false, error: "auth_required" }), true;
    if (!isSameAccount(me, claimed)) return json(403, { ok: false, error: "forbidden" }), true;
    return json(200, { ok: true, login: me.login, friends: friendRowsFor(me.login) }), true;
  }

  if ((u.pathname === "/api/dev/friends/add" || u.pathname === "/api/dev/friends/remove") && req.method === "POST") {
    const body = await readBody(req);
    const a = accountForRequest(req);
    if (!a) return json(401, { ok: false, error: "auth_required" }), true;
    const claimed = String(body?.login || body?.userId || a.login).trim();
    if (!isSameAccount(a, claimed)) return json(403, { ok: false, error: "forbidden" }), true;
    const friend = String(body?.friend || body?.target || "").trim();
    const s = loadStore();
    const b = s.accounts[friend] || Object.values(s.accounts).find((x) => x.userId === friend);
    if (!b) return json(404, { ok: false, error: "unknown_user" }), true;
    if (b.login === a.login) return json(400, { ok: false, error: "self_friend" }), true;
    if (!Array.isArray(a.friends)) a.friends = [];
    if (!Array.isArray(b.friends)) b.friends = [];
    if (u.pathname.endsWith("/remove")) {
      a.friends = a.friends.filter((f) => f !== b.login);
      b.friends = b.friends.filter((f) => f !== a.login);
      saveStore();
      return json(200, { ok: true, removed: b.login, friends: friendRowsFor(a.login) }), true;
    }
    if (a.friends.includes(b.login)) {
      return json(409, { ok: false, error: "already_friends", friends: friendRowsFor(a.login) }), true;
    }
    a.friends.push(b.login);
    if (!b.friends.includes(a.login)) b.friends.push(a.login);
    saveStore();
    return json(200, { ok: true, added: b.login, friends: friendRowsFor(a.login) }), true;
  }

  if (u.pathname === "/api/dev/chat" && req.method === "GET") {
    const peer = String(u.searchParams.get("peer") || "").trim();
    const channel = String(u.searchParams.get("channel") || (peer ? "dm" : "global"));
    const s = loadStore();
    if (channel === "global") {
      return json(200, { ok: true, channel: "global", messages: s.global.slice(-200) }), true;
    }
    const me = accountForRequest(req);
    if (!me) return json(401, { ok: false, error: "auth_required" }), true;
    const claimed = String(u.searchParams.get("userId") || u.searchParams.get("login") || me.login).trim();
    if (!isSameAccount(me, claimed)) return json(403, { ok: false, error: "forbidden" }), true;
    const login = me.login;
    if (!peer) return json(400, { ok: false, error: "login_and_peer_required" }), true;
    const key = dmKey(login, peer);
    const messages = s.dms[key] || [];
    return json(200, { ok: true, channel: "dm", peer, key, messages }), true;
  }

  if (u.pathname === "/api/dev/chat" && req.method === "POST") {
    const body = await readBody(req);
    const me = accountForRequest(req);
    if (!me) return json(401, { ok: false, error: "auth_required" }), true;
    const claimed = String(body?.login || body?.userId || me.login).trim();
    if (!isSameAccount(me, claimed)) return json(403, { ok: false, error: "forbidden" }), true;
    const login = me.login;
    const peer = String(body?.peer || "").trim();
    const text = String(body?.text || body?.message || "").trim();
    const channel = String(body?.channel || (peer ? "dm" : "global"));
    if (!text) return json(400, { ok: false, error: "login_and_text_required" }), true;
    if (text.length > 500) return json(400, { ok: false, error: "too_long" }), true;
    const s = loadStore();
    const msg = {
      id: `m_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
      from: login,
      fromName: me.profile?.nickname || login,
      text,
      ts: Date.now(),
    };
    if (channel === "global" && !peer) {
      s.global.push(msg);
      if (s.global.length > 500) s.global = s.global.slice(-400);
      saveStore();
      return json(200, { ok: true, channel: "global", message: msg }), true;
    }
    if (!peer) return json(400, { ok: false, error: "peer_required" }), true;
    const a = s.accounts[login];
    if (a && !(a.friends || []).includes(peer)) {
      return json(403, { ok: false, error: "not_friends" }), true;
    }
    const key = dmKey(login, peer);
    if (!s.dms[key]) s.dms[key] = [];
    s.dms[key].push(msg);
    if (s.dms[key].length > 500) s.dms[key] = s.dms[key].slice(-400);
    saveStore();
    return json(200, { ok: true, channel: "dm", peer, key, message: msg }), true;
  }

  return false;
}

// Auto-seed on first import so login1–4 exist before first request.
seedQaAccounts();
