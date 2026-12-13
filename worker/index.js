// Ziyaret sayacı. Yalnızca gün, sayfa ve adet saklanır; IP, çerez veya kimlik tutulmaz.
import { DurableObject } from "cloudflare:workers";

// Gün sınırı Türkiye saatine göre.
const day = ago => new Date(Date.now() + 3 * 3600e3 - ago * 86400e3).toISOString().slice(0, 10);

export class Stats extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.failures = new Map(); // hatalı şifre denemeleri; yalnızca bellekte, kaydedilmez
    ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS hits (day TEXT, path TEXT, views INTEGER, visits INTEGER, PRIMARY KEY (day, path))");
  }
  hit(path, visit) {
    this.ctx.storage.sql.exec("INSERT INTO hits VALUES (?, ?, 1, ?) ON CONFLICT (day, path) DO UPDATE SET views = views + 1, visits = visits + excluded.visits", day(0), path, visit);
  }
  // 5 hatalı denemeden sonra 15 dakika beklenir.
  login(who, ok) {
    const f = this.failures.get(who) || { count: 0, until: 0 };
    if (f.until > Date.now()) return false;
    if (ok) this.failures.delete(who);
    else this.failures.set(who, ++f.count >= 5 ? { count: 0, until: Date.now() + 15 * 60e3 } : f);
    return true;
  }
  report() {
    const sql = this.ctx.storage.sql;
    const sum = since => sql.exec("SELECT COALESCE(SUM(views), 0) AS views, COALESCE(SUM(visits), 0) AS visits FROM hits WHERE day >= ?", since).one();
    return {
      today: sum(day(0)), week: sum(day(6)), month: sum(day(29)), total: sum(""),
      days: sql.exec("SELECT day, SUM(views) AS views, SUM(visits) AS visits FROM hits WHERE day >= ? GROUP BY day ORDER BY day DESC", day(13)).toArray(),
      pages: sql.exec("SELECT path, SUM(views) AS views FROM hits WHERE day >= ? GROUP BY path ORDER BY views DESC LIMIT 10", day(29)).toArray()
    };
  }
}

const REPO = "https://api.github.com/repos/Acquerr/midb";
const json = (data, status = 200) => Response.json(data, { status, headers: { "cache-control": "no-store" } });
const digest = async t => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)));
async function same(a, b) {
  const [x, y] = await Promise.all([digest(a), digest(b)]);
  return x.reduce((diff, byte, i) => diff | (byte ^ y[i]), 0) === 0;
}

// Panel şifreyle giriş yapınca yalnızca aşağıdaki GitHub işlemleri yapılabilir.
async function github(request, env, url, stats) {
  if (!env.ADMIN_PASSWORD || !env.GITHUB_TOKEN) return json({ error: "şifre henüz Cloudflare'de ayarlanmadı" }, 503);
  if (env.ADMIN_PASSWORD.length < 10) return json({ error: "şifre en az 10 karakter olmalı" }, 503);
  let given = "";
  try { given = decodeURIComponent(request.headers.get("x-admin-key") || ""); } catch (e) {}
  const ok = await same(given, env.ADMIN_PASSWORD);
  if (!await stats.login(request.headers.get("cf-connecting-ip") || "?", ok)) return json({ error: "çok fazla deneme, 15 dakika bekle" }, 429);
  if (!ok) return json({ error: "şifre yanlış" }, 401);

  const path = url.pathname.slice("/api/gh".length), headers = { authorization: "Bearer " + env.GITHUB_TOKEN, accept: "application/vnd.github+json", "user-agent": "midb-panel" };
  const file = "/contents/data/edits.json";
  let target, init = { headers };
  if (request.method === "GET" && path === "") target = REPO;
  else if (request.method === "GET" && path === file) target = REPO + file + "?ref=main";
  else if (request.method === "GET" && path === "/commits") target = REPO + "/commits?per_page=5";
  else if (request.method === "GET" && /^\/commits\/[0-9a-f]{40}\/check-runs$/.test(path)) target = REPO + path;
  else if (request.method === "PUT" && path === file && request.headers.get("origin") === url.origin) {
    const { message, content, sha } = await request.json();
    target = REPO + file;
    init = { method: "PUT", headers, body: JSON.stringify({ message: String(message).slice(0, 200), content, sha, branch: "main" }) };
  } else return json({ error: "izin verilmeyen işlem" }, 403);

  const res = await fetch(target, init);
  if (!res.ok) return json({ error: "GitHub " + res.status + " (GITHUB_TOKEN iznini kontrol et)" }, res.status);
  const data = await res.json();
  return json(target === REPO ? { permissions: data.permissions } : data);
}

// Statik dosyalar doğrudan sunulur; yalnızca dosya olmayan adresler buraya gelir.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const stats = () => env.STATS.get(env.STATS.idFromName("site"));
    if (url.pathname === "/api/gh" || url.pathname.startsWith("/api/gh/")) return github(request, env, url, stats());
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
