// Sistem sayfalarını üretir: node build.js (veri değişince çalıştır)
const fs = require("fs"), vm = require("vm");
const ctx = { window: {}, Views: {}, loadImage() {} }; vm.createContext(ctx);
const load = f => vm.runInContext(fs.readFileSync(f, "utf8"), ctx);
load("data-categories.js"); vm.runInContext("var DB = window.DB", ctx);
["data-small-arms.js","data-land.js","data-air.js","data-sea-defense.js","data-extra.js","data-more.js","data-new.js","data-fixes.js","data-about.js","utils.js","view-detail.js"].forEach(load);
vm.runInContext(`
  var pages = DB.systems.map(s => {
    const app = { innerHTML: "", querySelector: () => null };
    Views.detail(app, s.id);
    return [s, app.innerHTML, ABOUT[s.id]];
  });`, ctx);
const esc = t => t.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
for (const [s, body, about] of ctx.pages) {
  const html = body.replace(/href="#\//g, 'href="index.html#/').replace("<figure></figure>", `<p style="margin-bottom:14px">${esc(about)}</p><figure></figure>`);
  fs.writeFileSync(`sistem-${s.id}.html`, `<!doctype html>
<html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(s.name)} özellikleri | Military Intelligence Database</title>
<meta name="description" content="${esc(about)}">
<link rel="stylesheet" href="style-base.css"><link rel="stylesheet" href="style-components.css"></head>
<body><header class="top"><a class="brand" href="index.html">◈ MIL<span>INTEL</span>DB</a>
<nav><a href="index.html#/">Panel</a><a href="index.html#/kategoriler">Kategoriler</a><a href="index.html#/ara">Ara</a><a href="index.html#/karsilastir">Karşılaştır</a><a href="index.html#/ulkeler">Ülkeler</a><a href="index.html#/favoriler">Favoriler</a><a href="index.html#/zaman">Zaman</a><a href="index.html#/test">Test</a></nav></header>
<main>${html}</main>
<footer><p>Kamuya açık kaynaklardan derlenmiş eğitim amaçlı bilgiler. Satış veya kullanım talimatı içermez.</p><a href="index.html#/hakkinda">Hakkında ve gizlilik</a></footer>
<script src="utils.js"></script><script src="images.js"></script><script src="features.js"></script>
<script>loadImage(${JSON.stringify({ name: s.name, wiki: s.wiki })}, document.querySelector("figure"));</script>
</body></html>
`);
}
console.log(ctx.pages.length, "sayfa");

// Site haritası ve robots.txt
const BASE = "https://midb.aberattascii.workers.dev";
const urls = ["/", ...ctx.pages.map(([s]) => `/sistem-${s.id}`)];
fs.writeFileSync("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `<url><loc>${BASE}${u}</loc></url>`).join("\n")}
</urlset>
`);
fs.writeFileSync("robots.txt", `User-agent: *\nAllow: /\nSitemap: ${BASE}/sitemap.xml\n`);
