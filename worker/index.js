// Ziyaret sayacı. Yalnızca gün, sayfa ve adet saklanır; IP, çerez veya kimlik tutulmaz.
import { DurableObject } from "cloudflare:workers";

// Gün sınırı Türkiye saatine göre.
const day = ago => new Date(Date.now() + 3 * 3600e3 - ago * 86400e3).toISOString().slice(0, 10);

export class Stats extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS hits (day TEXT, path TEXT, views INTEGER, visits INTEGER, PRIMARY KEY (day, path))");
    ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS reports (id TEXT, reason TEXT, count INTEGER, last TEXT, PRIMARY KEY (id, reason))");
  }
  hit(path, visit) {
    this.ctx.storage.sql.exec("INSERT INTO hits VALUES (?, ?, 1, ?) ON CONFLICT (day, path) DO UPDATE SET views = views + 1, visits = visits + excluded.visits", day(0), path, visit);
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
    if (url.pathname === "/api/stats" && request.method === "GET")
      return Response.json(await stats().report(), { headers: { "cache-control": "no-store" } });
    if (url.pathname === "/api/hit" && request.method === "POST") {
      if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403 });
      let body = {};
      try { body = await request.json(); } catch (e) {}
      if (!/^\/(sistem-[a-z0-9-]{1,70})?$/.test(body?.path)) return new Response(null, { status: 400 });
      await stats().hit(body.path, body.visit ? 1 : 0);
      return new Response(null, { status: 204 });
    }
    return new Response("Sayfa bulunamadı", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
  }
};
