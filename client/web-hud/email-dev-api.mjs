/**
 * Dev mail: one-time codes for e-mail verification and password reset.
 * Letters go to a file outbox (data/outbox.json) + server log until a real mail provider is wired.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { accountForRequest, findAccountByEmail, saveAccountsStore } from "./accounts-dev-api.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUTBOX_PATH = path.join(__dirname, "data", "outbox.json");
const OUTBOX_KEEP = 200;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MIN_PASSWORD = 4;
const CODE_TTL_MS = 15 * 60 * 1000;
const RESEND_COOLDOWN_MS = 30 * 1000;
const MAX_TRIES = 5;

/** `${purpose}:${email}` → { userId, hash, exp, tries, sentAt } */
const codes = new Map();

const devTools = () => process.env.MVP_DEV_TOOLS === "1";
const hashCode = (code) => crypto.createHash("sha256").update(String(code)).digest("hex");
const normEmail = (v) => String(v || "").trim().toLowerCase();

export function sendMail({ to, subject, text }) {
  let box = [];
  try {
    if (fs.existsSync(OUTBOX_PATH)) box = JSON.parse(fs.readFileSync(OUTBOX_PATH, "utf8"));
  } catch {
    box = [];
  }
  box.push({ to, subject, text, ts: Date.now() });
  fs.mkdirSync(path.dirname(OUTBOX_PATH), { recursive: true });
  fs.writeFileSync(OUTBOX_PATH, JSON.stringify(box.slice(-OUTBOX_KEEP), null, 2), "utf8");
  console.log(`[mail] → ${to} · ${subject}`);
}

/** @returns {{ code?: string, error?: string, retryInMs?: number }} */
function issueCode(purpose, email, userId) {
  const key = `${purpose}:${email}`;
  const prev = codes.get(key);
  if (prev && Date.now() - prev.sentAt < RESEND_COOLDOWN_MS) {
    return { error: "too_soon", retryInMs: RESEND_COOLDOWN_MS - (Date.now() - prev.sentAt) };
  }
  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
  codes.set(key, { userId, hash: hashCode(code), exp: Date.now() + CODE_TTL_MS, tries: 0, sentAt: Date.now() });
  return { code };
}

/** Checks and burns a code. @returns {string|null} error code, or null when accepted. */
export function consumeEmailCode(purpose, email, userId, code) {
  const key = `${purpose}:${normEmail(email)}`;
  const entry = codes.get(key);
  if (!String(code || "").trim()) return "code_required";
  if (!entry || entry.userId !== userId) return "bad_code";
  if (Date.now() > entry.exp) {
    codes.delete(key);
    return "code_expired";
  }
  if (entry.tries >= MAX_TRIES) {
    codes.delete(key);
    return "too_many_tries";
  }
  if (entry.hash !== hashCode(String(code).trim())) {
    entry.tries += 1;
    return "bad_code";
  }
  codes.delete(key);
  return null;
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
export async function handleEmailDevApi(req, res, send) {
  const u = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  const routes = ["/api/dev/email/send-code", "/api/dev/password/forgot", "/api/dev/password/reset"];
  if (!routes.includes(u.pathname) || req.method !== "POST") return false;

  const json = (code, body) =>
    send(res, code, body, { "Content-Type": "application/json; charset=utf-8" });
  const body = await readBody(req);
  const email = normEmail(body.email);
  if (!EMAIL_RE.test(email)) return json(400, { ok: false, error: "invalid_email" }), true;

  if (u.pathname === "/api/dev/email/send-code") {
    const me = accountForRequest(req);
    if (!me) return json(401, { ok: false, error: "auth_required" }), true;
    const other = findAccountByEmail(email);
    if (other && other.userId !== me.userId) return json(409, { ok: false, error: "email_already_linked" }), true;
    const out = issueCode("verify", email, me.userId);
    if (out.error) return json(429, { ok: false, error: out.error, retryInMs: out.retryInMs }), true;
    sendMail({
      to: email,
      subject: "Mythfel — код подтверждения e-mail",
      text: `Ваш код: ${out.code}\nОн действует 15 минут. Если вы не привязывали почту, просто проигнорируйте письмо.`,
    });
    return json(200, { ok: true, sent: true, ...(devTools() ? { devCode: out.code } : {}) }), true;
  }

  if (u.pathname === "/api/dev/password/forgot") {
    const acc = findAccountByEmail(email);
    let devCode;
    if (acc) {
      const out = issueCode("reset", email, acc.userId);
      if (out.error) return json(429, { ok: false, error: out.error, retryInMs: out.retryInMs }), true;
      sendMail({
        to: email,
        subject: "Mythfel — сброс пароля",
        text: `Код для сброса пароля: ${out.code}\nОн действует 15 минут. Если это были не вы, просто проигнорируйте письмо.`,
      });
      devCode = out.code;
    }
    // Same answer whether or not the address is known, so the endpoint does not reveal accounts.
    return json(200, { ok: true, sent: true, ...(devTools() && devCode ? { devCode } : {}) }), true;
  }

  const password = String(body.password ?? "");
  if (password.length < MIN_PASSWORD) return json(400, { ok: false, error: "weak_password" }), true;
  const acc = findAccountByEmail(email);
  const err = consumeEmailCode("reset", email, acc?.userId, body.code);
  if (!acc || err) return json(400, { ok: false, error: err || "bad_code" }), true;
  acc.password = password;
  acc.sessionTokens = [];
  saveAccountsStore();
  return json(200, { ok: true, login: acc.login }), true;
}
