// Üyelik: kullanıcı adı + parola. Parola PBKDF2 ile tuzlanıp özetlenir, oturum anahtarının yalnızca özeti saklanır.
// E-posta, ad, IP ya da ham parola saklanmaz. Hesapla yalnızca favoriler, notlar ve ayarlar eşitlenir.
import { DurableObject } from "cloudflare:workers";

const enc = new TextEncoder();
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
const sha = async text => hex(await crypto.subtle.digest("SHA-256", enc.encode(text)));
const KEY = /^(fav|cmp|seen|recent|saved|qhist|rows|ts|plain|imp|theme|note:[a-z0-9-]{1,80})$/;
const DAY = 86400e3;

async function derive(pass, salt) {
  const key = await crypto.subtle.importKey("raw", enc.encode(pass), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode(salt), iterations: 100000 }, key, 256));
}
const same = (a, b) => { if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; };

export class Accounts extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    const sql = ctx.storage.sql;
    sql.exec("CREATE TABLE IF NOT EXISTS users (name TEXT PRIMARY KEY, salt TEXT, hash TEXT, data TEXT, updated INTEGER, created INTEGER)");
    sql.exec("CREATE TABLE IF NOT EXISTS sessions (sid TEXT PRIMARY KEY, name TEXT, expires INTEGER)");
    sql.exec("CREATE TABLE IF NOT EXISTS tries (key TEXT, t INTEGER)");
  }
  // Kaba kuvvet ve toplu kayıt denemelerini sınırlar: anahtar başına pencere içinde en fazla n deneme.
  limited(key, n, windowMs, add) {
    const sql = this.ctx.storage.sql, now = Date.now();
    sql.exec("DELETE FROM tries WHERE t < ?", now - 3600e3);
    const c = sql.exec("SELECT COUNT(*) AS c FROM tries WHERE key = ? AND t > ?", key, now - windowMs).one().c;
    if (add) sql.exec("INSERT INTO tries VALUES (?, ?)", key, now);
    return c >= n;
  }
  async session(sid) {
    if (!sid) return null;
    const sql = this.ctx.storage.sql, id = await sha(sid);
    const row = sql.exec("SELECT name, expires FROM sessions WHERE sid = ?", id).toArray()[0];
    if (!row || row.expires < Date.now()) { if (row) sql.exec("DELETE FROM sessions WHERE sid = ?", id); return null; }
    return row.name;
  }
  async open(name) {
    const sid = hex(crypto.getRandomValues(new Uint8Array(32)));
    this.ctx.storage.sql.exec("INSERT INTO sessions VALUES (?, ?, ?)", await sha(sid), name, Date.now() + 60 * DAY);
    return sid;
  }
  async register(name, pass, who) {
    const sql = this.ctx.storage.sql;
    if (this.limited("r:" + who, 5, 3600e3, true)) return { error: "Çok fazla deneme. Bir saat sonra tekrar dene.", status: 429 };
    if (sql.exec("SELECT COUNT(*) AS c FROM users").one().c >= 20000) return { error: "Yeni üyelik şu an kapalı.", status: 503 };
    if (sql.exec("SELECT 1 FROM users WHERE name = ?", name).toArray().length) return { error: "Bu kullanıcı adı alınmış.", status: 409 };
    const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
    sql.exec("INSERT INTO users VALUES (?, ?, ?, '{}', ?, ?)", name, salt, await derive(pass, salt), Date.now(), Date.now());
    return { sid: await this.open(name), user: name };
  }
  async login(name, pass, who) {
    const sql = this.ctx.storage.sql;
    if (this.limited("u:" + name, 8, 900e3) || this.limited("i:" + who, 20, 900e3)) return { error: "Çok fazla hatalı deneme. 15 dakika sonra tekrar dene.", status: 429 };
    const row = sql.exec("SELECT salt, hash FROM users WHERE name = ?", name).toArray()[0];
    // Kullanıcı yoksa da aynı işlem yapılır, böylece süreden hangi adların kayıtlı olduğu anlaşılmaz.
    const hash = await derive(pass, row ? row.salt : "0".repeat(32));
    if (!row || !same(hash, row.hash)) { this.limited("u:" + name, 99, 1, true); this.limited("i:" + who, 99, 1, true); return { error: "Kullanıcı adı ya da parola yanlış.", status: 401 }; }
    return { sid: await this.open(name), user: name };
  }
  logout(sid) { return sha(sid || "").then(id => { this.ctx.storage.sql.exec("DELETE FROM sessions WHERE sid = ?", id); }); }
  async me(sid) {
    const name = await this.session(sid);
    if (!name) return null;
    const row = this.ctx.storage.sql.exec("SELECT data, updated FROM users WHERE name = ?", name).one();
    return { user: name, data: JSON.parse(row.data), updated: row.updated };
  }
  async save(sid, data) {
    const name = await this.session(sid);
    if (!name) return null;
    const clean = {};
    let size = 0;
    for (const [k, v] of Object.entries(data || {})) {
      if (!KEY.test(k) || typeof v !== "string" || v.length > 4000) continue;
      size += k.length + v.length;
      if (size > 120000) break;
      clean[k] = v;
    }
    const updated = Date.now();
    this.ctx.storage.sql.exec("UPDATE users SET data = ?, updated = ? WHERE name = ?", JSON.stringify(clean), updated, name);
    return { updated };
  }
  async password(sid, oldPass, newPass) {
    const name = await this.session(sid);
    if (!name) return { error: "Oturum bitti.", status: 401 };
    if (this.limited("u:" + name, 8, 900e3)) return { error: "Çok fazla deneme.", status: 429 };
    const sql = this.ctx.storage.sql, row = sql.exec("SELECT salt, hash FROM users WHERE name = ?", name).one();
    if (!same(await derive(oldPass, row.salt), row.hash)) { this.limited("u:" + name, 99, 1, true); return { error: "Eski parola yanlış.", status: 401 }; }
    const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
    sql.exec("UPDATE users SET salt = ?, hash = ? WHERE name = ?", salt, await derive(newPass, salt), name);
    sql.exec("DELETE FROM sessions WHERE name = ? AND sid != ?", name, await sha(sid));
    return { ok: true };
  }
  async remove(sid, pass) {
    const name = await this.session(sid);
    if (!name) return { error: "Oturum bitti.", status: 401 };
    if (this.limited("u:" + name, 8, 900e3)) return { error: "Çok fazla deneme.", status: 429 };
    const sql = this.ctx.storage.sql, row = sql.exec("SELECT salt, hash FROM users WHERE name = ?", name).one();
    if (!same(await derive(pass, row.salt), row.hash)) { this.limited("u:" + name, 99, 1, true); return { error: "Parola yanlış.", status: 401 }; }
    sql.exec("DELETE FROM users WHERE name = ?", name);
    sql.exec("DELETE FROM sessions WHERE name = ?", name);
    return { ok: true };
  }
  count() { return this.ctx.storage.sql.exec("SELECT COUNT(*) AS c FROM users").one().c; }
}

const cookie = (sid, age) => `sid=${sid}; HttpOnly; Secure; SameSite=Lax; Path=/api/account; Max-Age=${age}`;
const sidOf = request => ((request.headers.get("cookie") || "").match(/(?:^|; )sid=([0-9a-f]{64})/) || [])[1] || "";
const json = (body, status = 200, headers = {}) => Response.json(body, { status, headers: { "cache-control": "no-store", ...headers } });

// /api/account/* isteklerini karşılar; eşleşmezse null döner.
export async function handleAccount(request, env, url) {
  if (!url.pathname.startsWith("/api/account/")) return null;
  const box = env.ACCOUNTS.get(env.ACCOUNTS.idFromName("main"));
  const action = url.pathname.slice(13), sid = sidOf(request);
  if (request.method !== "GET" && request.headers.get("origin") !== url.origin) return json({ error: "İstek reddedildi." }, 403);
  const body = request.method === "GET" ? {} : await request.json().catch(() => ({}));
  const who = await sha(request.headers.get("cf-connecting-ip") || "?");
  const name = typeof body.user === "string" ? body.user.trim().toLowerCase() : "";
  const pass = typeof body.pass === "string" ? body.pass : "";
  const fine = () => /^[a-z0-9_]{3,24}$/.test(name) && pass.length >= 8 && pass.length <= 128;
  if (action === "register" && request.method === "POST") {
    if (!fine()) return json({ error: "Kullanıcı adı 3–24 harf, rakam veya _ olmalı; parola en az 8 karakter olmalı." }, 400);
    const r = await box.register(name, pass, who);
    return r.error ? json({ error: r.error }, r.status) : json({ user: r.user }, 200, { "set-cookie": cookie(r.sid, 60 * 86400) });
  }
  if (action === "login" && request.method === "POST") {
    if (!/^[a-z0-9_]{3,24}$/.test(name) || !pass || pass.length > 128) return json({ error: "Kullanıcı adı ya da parola yanlış." }, 401);
    const r = await box.login(name, pass, who);
    return r.error ? json({ error: r.error }, r.status) : json({ user: r.user }, 200, { "set-cookie": cookie(r.sid, 60 * 86400) });
  }
  if (action === "logout" && request.method === "POST") { await box.logout(sid); return json({ ok: true }, 200, { "set-cookie": cookie("", 0) }); }
  if (action === "me" && request.method === "GET") { const me = await box.me(sid); return me ? json(me) : json({ user: null }); }
  if (action === "data" && request.method === "PUT") { const r = await box.save(sid, body.data); return r ? json(r) : json({ error: "Oturum yok." }, 401); }
  if (action === "password" && request.method === "POST") {
    if (typeof body.new !== "string" || body.new.length < 8 || body.new.length > 128) return json({ error: "Yeni parola en az 8 karakter olmalı." }, 400);
    const r = await box.password(sid, String(body.old || ""), body.new);
    return r.error ? json({ error: r.error }, r.status) : json({ ok: true });
  }
  if (action === "delete" && request.method === "POST") {
    const r = await box.remove(sid, String(body.pass || ""));
    return r.error ? json({ error: r.error }, r.status) : json({ ok: true }, 200, { "set-cookie": cookie("", 0) });
  }
  return json({ error: "Bulunamadı." }, 404);
}
