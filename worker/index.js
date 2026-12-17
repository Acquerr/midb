// Ziyaret sayacı. Yalnızca gün bazında adetler saklanır (sayfa, cihaz türü, ülke vb.); IP, çerez veya kimlik tutulmaz.
import { DurableObject } from "cloudflare:workers";
import { handleAccount } from "./accounts.js";
export { Accounts } from "./accounts.js";

// Gün sınırı Türkiye saatine göre.
const day = ago => new Date(Date.now() + 3 * 3600e3 - ago * 86400e3).toISOString().slice(0, 10);

// Ziyaretin dökümü: cihaz, sistem, tarayıcı, geliş kaynağı, ülke ve kıta. Ham tarayıcı bilgisi saklanmaz.
function describe(request, body) {
  const ua = request.headers.get("user-agent") || "", cf = request.cf || {};
  // iPad'deki Safari kendini Mac olarak tanıtır; dokunmatik bilgisiyle ayrılır.
  const ipad = /iPad/.test(ua) || (/Macintosh/.test(ua) && body.touch);
  const device = ipad || /Tablet|Android(?!.*Mobile)/.test(ua) ? "Tablet" : /iPhone|iPod|Android|Mobile/.test(ua) ? "Telefon" : "Bilgisayar";
  const os = ipad ? "iPadOS" : /iPhone|iPod/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Macintosh/.test(ua) ? "macOS" : /Linux|CrOS/.test(ua) ? "Linux" : "Diğer";
  const browser = /Edg/.test(ua) ? "Edge" : /OPR|Opera/.test(ua) ? "Opera" : /SamsungBrowser/.test(ua) ? "Samsung Internet" : /Firefox|FxiOS/.test(ua) ? "Firefox" : /Chrome|CriOS/.test(ua) ? "Chrome" : /Safari/.test(ua) ? "Safari" : "Diğer";
  const from = typeof body.from === "string" && /^[a-z0-9.-]{3,60}$/.test(body.from) ? body.from.replace(/^(www|m|l)\./, "") : "Doğrudan";
  return { device, os, browser, from, country: /^[A-Z]{2}$/.test(cf.country) ? cf.country : "??", continent: /^[A-Z]{2}$/.test(cf.continent) ? cf.continent : "??" };
}

export class Stats extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS hits (day TEXT, path TEXT, views INTEGER, visits INTEGER, PRIMARY KEY (day, path))");
    ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS reports (id TEXT, reason TEXT, count INTEGER, last TEXT, PRIMARY KEY (id, reason))");
    ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS pick (day TEXT PRIMARY KEY, seed INTEGER)");
    ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS visitors (day TEXT, kind TEXT, key TEXT, n INTEGER, PRIMARY KEY (day, kind, key))");
  }
  // Günün seçkisi için elle verilen tohum: yalnızca o gün için geçerlidir, ertesi gün kendiliğinden biter.
  daily(set) {
    const sql = this.ctx.storage.sql;
    if (set !== undefined) {
      sql.exec("DELETE FROM pick");
      if (set) sql.exec("INSERT INTO pick VALUES (?, ?)", day(0), set);
    }
    const row = sql.exec("SELECT seed FROM pick WHERE day = ?", day(0)).toArray()[0];
    return { seed: row ? row.seed : 0 };
  }
  hit(path, visit, who) {
    this.ctx.storage.sql.exec("INSERT INTO hits VALUES (?, ?, 1, ?) ON CONFLICT (day, path) DO UPDATE SET views = views + 1, visits = visits + excluded.visits", day(0), path, visit);
    if (who) for (const [kind, key] of Object.entries(who)) {
      // Uydurma geliş kaynakları depoyu şişirmesin: günde en fazla 200 farklı adres.
      const many = kind === "from" && !this.ctx.storage.sql.exec("SELECT 1 FROM visitors WHERE day = ? AND kind = 'from' AND key = ?", day(0), key).toArray().length &&
        this.ctx.storage.sql.exec("SELECT COUNT(*) AS n FROM visitors WHERE day = ? AND kind = 'from'", day(0)).one().n >= 200;
      this.ctx.storage.sql.exec("INSERT INTO visitors VALUES (?, ?, ?, 1) ON CONFLICT (day, kind, key) DO UPDATE SET n = n + 1", day(0), kind, many ? "Diğer" : key);
    }
  }
  // Dökümler: { gün|hafta|ay: { tür: [[ad, adet], …] } }; gün = bugün, hafta = son 7 gün, ay = son 30 gün.
  audience() {
    const result = {};
    for (const [name, since] of [["day", day(0)], ["week", day(6)], ["month", day(29)]]) {
      const part = result[name] = {};
      for (const row of this.ctx.storage.sql.exec("SELECT kind, key, SUM(n) AS n FROM visitors WHERE day >= ? GROUP BY kind, key ORDER BY n DESC", since))
        (part[row.kind] ||= []).push([row.key, row.n]);
    }
    return result;
  }
  // Hata bildirimleri: yalnızca sistem, neden, adet ve gün saklanır. En fazla 500 satır.
  complain(id, reason) {
    const sql = this.ctx.storage.sql;
    const known = sql.exec("SELECT 1 FROM reports WHERE id = ? AND reason = ?", id, reason).toArray().length;
    if (!known && sql.exec("SELECT COUNT(*) AS n FROM reports").one().n >= 500) return;
    sql.exec("INSERT INTO reports VALUES (?, ?, 1, ?) ON CONFLICT (id, reason) DO UPDATE SET count = count + 1, last = excluded.last", id, reason, day(0));
  }
  complaints(done) {
    const sql = this.ctx.storage.sql;
    if (done) sql.exec("DELETE FROM reports WHERE id = ? AND reason = ?", String(done.id), String(done.reason));
    return sql.exec("SELECT * FROM reports ORDER BY last DESC, count DESC").toArray();
  }
  report() {
    const sql = this.ctx.storage.sql;
    const sum = since => sql.exec("SELECT COALESCE(SUM(views), 0) AS views, COALESCE(SUM(visits), 0) AS visits FROM hits WHERE day >= ?", since).one();
    return {
      today: sum(day(0)), week: sum(day(6)), month: sum(day(29)), total: sum(""),
      days: sql.exec("SELECT day, SUM(views) AS views, SUM(visits) AS visits FROM hits WHERE day >= ? GROUP BY day ORDER BY day DESC", day(13)).toArray(),
      pages: sql.exec("SELECT path, SUM(views) AS views FROM hits WHERE day >= ? GROUP BY path ORDER BY views DESC LIMIT 500", day(29)).toArray()
    };
  }
}

// Depoya yazabilen bir GitHub hesabının anahtarı mı?
async function isOwner(request) {
  const authorization = request.headers.get("authorization") || "";
  if (!authorization.startsWith("Bearer ")) return false;
  const res = await fetch("https://api.github.com/repos/Acquerr/midb", { headers: { authorization, accept: "application/vnd.github+json", "user-agent": "midb-panel" } });
  return res.ok && !!((await res.json()).permissions || {}).push;
}

// Statik dosyalar doğrudan sunulur; yalnızca dosya olmayan adresler buraya gelir.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const stats = () => env.STATS.get(env.STATS.idFromName("site"));
    const account = await handleAccount(request, env, url);
    if (account) return account;
    if (url.pathname === "/api/report" && request.method === "POST") {
      if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403 });
      const body = await request.json().catch(() => ({}));
      if (!/^[a-z0-9-]{1,80}$/.test(body.id) || !["image", "info", "missing"].includes(body.reason)) return new Response(null, { status: 400 });
      await stats().complain(body.id, body.reason);
      return new Response(null, { status: 204 });
    }
    if (url.pathname === "/api/reports" && ["GET", "DELETE"].includes(request.method)) {
      if (!await isOwner(request)) return new Response(null, { status: 401 });
      const done = request.method === "DELETE" ? await request.json().catch(() => null) : null;
      return Response.json(await stats().complaints(done), { headers: { "cache-control": "no-store" } });
    }
    if (url.pathname === "/api/daily") {
      if (request.method === "GET") return Response.json(await stats().daily(), { headers: { "cache-control": "no-store" } });
      if (request.method === "POST") {
        if (!await isOwner(request)) return new Response(null, { status: 401 });
        const body = await request.json().catch(() => ({}));
        const seed = body.seed === null ? 0 : Number.isInteger(body.seed) && body.seed > 0 && body.seed < 2 ** 31 ? body.seed : -1;
        if (seed < 0) return new Response(null, { status: 400 });
        return Response.json(await stats().daily(seed), { headers: { "cache-control": "no-store" } });
      }
    }
    if (url.pathname === "/api/stats" && request.method === "GET") {
      const report = await stats().report();
      // Ziyaretçi dökümü yalnızca site sahibine gönderilir.
      if (await isOwner(request)) report.audience = await stats().audience();
      return Response.json(report, { headers: { "cache-control": "no-store" } });
    }
    if (url.pathname === "/api/hit" && request.method === "POST") {
      if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403 });
      let body = {};
      try { body = await request.json(); } catch (e) {}
      if (!/^\/(sistem-[a-z0-9-]{1,70})?$/.test(body?.path)) return new Response(null, { status: 400 });
      await stats().hit(body.path, body.visit ? 1 : 0, body.visit ? describe(request, body) : null);
      return new Response(null, { status: 204 });
    }
    return new Response("Sayfa bulunamadı", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
  }
};
