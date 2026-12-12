// Cloudflare yayın sırasında çalıştırır: dist/ klasörünü üretir.
const fs = require("fs"), vm = require("vm");
const BASE = "https://midb.aberattascii.workers.dev";
const ctx = vm.createContext({});
// data/ içindeki kategori dosyaları sırayla tek katalogda birleştirilir.
const catalog = "const CATALOG = [];\n" + fs.readdirSync("data").filter(f => f.endsWith(".js")).sort().map(f => fs.readFileSync("data/" + f, "utf8")).join("\n");
vm.runInContext(catalog + fs.readFileSync("src/core.js", "utf8") + ";this.DB=DB;this.U=U", ctx);
const { DB, U } = ctx;

const seen = new Set();
for (const s of DB.systems) {
  if (!/^[a-z0-9-]+$/.test(s.id) || seen.has(s.id)) throw new Error("Geçersiz veya tekrarlanan id: " + s.id);
  if (!s.name || !s.country || !s.sources.length) throw new Error("Eksik zorunlu alan: " + s.id);
  seen.add(s.id);
}

const icons = {
  "": "M3 11l9-8 9 8M5 10v10h14V10",
  kategoriler: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  ara: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5",
  karsilastir: "M8 4v16M16 4v16M3 8h5M16 16h5",
  favoriler: "M12 3l2.7 5.8 6.3.7-4.7 4.3 1.3 6.2L12 16.9 6.4 20l1.3-6.2L3 9.5l6.3-.7z"
};
const nav = [["", "Keşfet"], ["kategoriler", "Kategoriler"], ["ara", "Ara"], ["karsilastir", "Karşılaştır"], ["favoriler", "Favoriler"]]
  .map(([p, t]) => `<a href="/#/${p}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[p]}"/></svg>${t}</a>`).join("");

const page = (title, description, main, scripts, head = "") => `<!doctype html>
<html lang="tr"><head><meta charset="utf-8">${head}
<script>try{document.documentElement.dataset.theme=localStorage.getItem("theme")||(matchMedia("(prefers-color-scheme: light)").matches?"light":"dark")}catch(e){}</script>
<link rel="apple-touch-icon" href="/icon.png"><link rel="icon" href="/icon.png"><link rel="manifest" href="/manifest.json">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${U.esc(title)}</title>
<meta name="description" content="${U.esc(description)}">
<link rel="stylesheet" href="/style.css"></head>
<body><header class="top"><a class="brand" href="/">MilIntel</a><button type="button" data-theme-toggle aria-label="Temayı değiştir"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/></svg></button></header>
${main}
<nav class="tabs">${nav}</nav>
<footer><p>Kamuya açık kaynaklardan derlenmiş eğitim amaçlı bilgiler. Satış veya kullanım talimatı içermez. Fotoğraflar Wikipedia / Wikimedia Commons'tan; yazar ve lisans bilgisi sistem sayfasında.</p><a href="/#/hakkinda">Hakkında ve gizlilik</a></footer>
${scripts}
</body></html>
`;
const js = (...files) => files.map(f => `<script src="/${f}"></script>`).join("");

fs.rmSync("dist", { recursive: true, force: true });
fs.mkdirSync("dist");
for (const f of fs.readdirSync("assets")) fs.copyFileSync("assets/" + f, "dist/" + f);
fs.writeFileSync("dist/systems.js", catalog);
fs.copyFileSync("styles/style.css", "dist/style.css");
for (const f of fs.readdirSync("src")) fs.copyFileSync("src/" + f, "dist/" + f);

fs.writeFileSync("dist/index.html", page("Military Intelligence Database", "Askeri teknolojiler için kaynaklı Türkçe bilgi ansiklopedisi.",
  `<main id="app" tabindex="-1"></main>`, js("systems.js", "core.js", "features.js", "views.js", "router.js", "images.js"),
  `<meta name="google-site-verification" content="VuA554ItKFFL8KtqPFdqNiZYxZpXhXEXVnUlB8yioK8" />`));

for (const s of DB.systems) {
  const rows = [["Üretici", U.val(s.maker)], ["Ülke", U.val(s.country)], ["Hizmete giriş", U.val(s.year)], ["Kullanım amacı", U.val(s.role)], ["Kamuya açık menzil", U.val(s.range)],
    ...Object.entries(s.specs).map(([k, v]) => [U.esc(k), U.val(v)]),
    ["Kullanıcı ülkeler", U.val(s.users.join(", ")) + (s.usersNote ? ` (${U.esc(s.usersNote)})` : s.users.length ? " (liste eksik olabilir)" : "")]];
  const peers = U.inCategory(s.category), at = peers.findIndex(x => x.id === s.id);
  const link = (x, label) => `<a href="/sistem-${x.id}"><small>${label}</small>${U.esc(x.name)}</a>`;
  const facts = [["Ülke", s.country], ["Hizmete giriş", s.year], ["Menzil", s.range]].filter(f => f[1]);
  const main = `<main><a class="crumb" href="/#/kategoriler/${s.category}">‹ ${U.cat(s.category)}</a>
<figure></figure>
<div class="lead"><h1>${U.esc(s.name)}</h1><p>${U.esc(s.role || "")}</p></div>
<div class="facts">${facts.map(([k, v]) => `<div><b>${U.esc(v)}</b><span>${k}</span></div>`).join("")}</div>
<p>${U.esc(s.about || "")}</p>
<p class="actions"><button type="button" class="primary" data-fav="${s.id}">☆ Favorilere ekle</button><a class="btn" href="/#/karsilastir/${s.id}">Karşılaştır</a><button type="button" data-share>Paylaş</button></p>
<h2>Özellikler</h2><table>${rows.map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join("")}</table>
<h2>Kaynakça</h2>${s.sources.map(u => `<p class="src"><a href="${U.esc(u)}" target="_blank" rel="noopener">${U.esc(u)}</a></p>`).join("")}<small>Erişim: Aralık 2026</small>
<div class="pager">${link(peers[(at + peers.length - 1) % peers.length], "Önceki")}${link(peers[(at + 1) % peers.length], "Sonraki")}</div>
<h2>Benzer sistemler</h2>${U.cards(peers.filter(x => x.id !== s.id))}</main>`;
  const img = s.wiki ? `<script>loadImage(${JSON.stringify({ name: s.name, wiki: s.wiki }).replace(/</g, "\\u003c")}, document.querySelector("figure"));</script>` : "";
  fs.writeFileSync(`dist/sistem-${s.id}.html`, page(`${s.name} özellikleri | Military Intelligence Database`, s.about || s.name, main,
    js("systems.js", "core.js", "features.js", "images.js") + img));
}

const urls = ["/", ...DB.systems.map(s => `/sistem-${s.id}`)];
fs.writeFileSync("dist/sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `<url><loc>${BASE}${u}</loc></url>`).join("\n")}\n</urlset>\n`);
fs.writeFileSync("dist/robots.txt", `User-agent: *\nAllow: /\nSitemap: ${BASE}/sitemap.xml\n`);
console.log(DB.systems.length, "sistem sayfası üretildi");
