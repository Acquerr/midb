// Cloudflare yayın sırasında çalıştırır: dist/ klasörünü üretir.
const fs = require("fs"), vm = require("vm"), findImages = require("./find-images.js"), findText = require("./find-text.js"), applyEdits = require("./apply-edits.js"), importSystems = require("./import.js"), { enrich } = require("./enrich.js"), PAGES = require("./pages.js"), { findOperators } = require("./find-operators.js"), { BOX } = require("./infobox.js"), applyFacts = require("./facts.js"), isOld = require("./old.js"), report = require("./report.js"), { repair, prune } = require("./audit.js"), cache = require("./cache.js");

(async () => {
const BASE = "https://midb.aberattascii.workers.dev";
const ctx = vm.createContext({});
// data/ içindeki kategori dosyaları sırayla tek katalogda birleştirilir.
let catalog = "const CATALOG = [];\n" + fs.readdirSync("data").filter(f => f.endsWith(".js")).sort().map(f => fs.readFileSync("data/" + f, "utf8")).join("\n");
// data/list/: toplu listeler (ad|ülke|yıl|üretici|wiki), data/*.js içindeki ayrıntılı kayıtlara eklenir.
const loader = `
const ULKE = {US:"ABD",GB:"Birleşik Krallık",SU:"SSCB",RU:"Rusya",CN:"Çin",DE:"Almanya",FR:"Fransa",IT:"İtalya",SE:"İsveç",CH:"İsviçre",AT:"Avusturya",BE:"Belçika",ES:"İspanya",PL:"Polonya",CZ:"Çekya",CS:"Çekoslovakya",SK:"Slovakya",HU:"Macaristan",FI:"Finlandiya",NL:"Hollanda",DK:"Danimarka",IL:"İsrail",IR:"İran",TR:"Türkiye",JP:"Japonya",KR:"Güney Kore",KP:"Kuzey Kore",IN:"Hindistan",PK:"Pakistan",CA:"Kanada",AU:"Avustralya",NZ:"Yeni Zelanda",BR:"Brezilya",AR:"Arjantin",MX:"Meksika",CO:"Kolombiya",CU:"Küba",ZA:"Güney Afrika",EG:"Mısır",AE:"BAE",SG:"Singapur",ID:"Endonezya",MM:"Myanmar",UA:"Ukrayna",BG:"Bulgaristan",RO:"Romanya",RS:"Sırbistan",YU:"Yugoslavya",HR:"Hırvatistan",GR:"Yunanistan",PT:"Portekiz",NO:"Norveç",KZ:"Kazakistan",AZ:"Azerbaycan"};
const slug = t => t.toLowerCase().replace(/ı/g,"i").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
for (const [cat, text] of LISTS) {
  const c = CATALOG.find(x => x.id === cat);
  const ids = new Set(CATALOG.flatMap(x => x.systems.map(s => s.id)));
  const names = new Set(c.systems.flatMap(s => [slug(s.name), slug(s.wiki || s.name)]));
  let source = "", yearLabel = "Yıl (listeye göre)", role = "";
  for (const line of text.split("\\n")) {
    if (line.startsWith("#kaynak ")) { source = line.slice(8).trim(); continue; }
    if (line.startsWith("#yil ")) { yearLabel = line.slice(5).trim(); continue; }
    if (line.startsWith("#tur ")) { role = line.slice(5).trim(); continue; }
    const [name, codes, year, maker, wiki] = line.split("|");
    if (!name || !codes || names.has(slug(name))) continue;
    names.add(slug(name));
    let id = slug(name);
    while (ids.has(id)) id += "-2";
    ids.add(id);
    const country = codes.split(" / ").map(k => { if (!ULKE[k]) throw new Error("Ülke kodu: " + line); return ULKE[k]; }).join(" / ");
    c.systems.push({ id, name, country, year: year ? +year : null, yearLabel, maker: maker || "", role, wiki: wiki === "-" ? "" : wiki || name, sources: [source === "wiki" ? "https://en.wikipedia.org/wiki/" + encodeURIComponent((wiki && wiki !== "-" ? wiki : name).replace(/ /g, "_")) : source] });
  }
}
`;
const lists = fs.readdirSync("data/list").sort().map(f => [f.replace(".txt", ""), fs.readFileSync("data/list/" + f, "utf8")]);
catalog += "\nconst LISTS = " + JSON.stringify(lists) + ";" + loader;
const known = await cache.load();
// Başarısız aramalar: iki kez üst üste bulunamayan sistem 3 gün boyunca yeniden sorgulanmaz (yayın süresi kısalır).
const tries = { ...((known["#denendi"] || {}).t || {}) }, DAY = 864e5, NOW = Date.now();
const waiting = (step, s) => { const t = tries[step + s.id]; return t && t.n >= 2 && NOW - t.at < 3 * DAY; };
const mark = (step, list, ok, complete) => { for (const s of list) { const k = step + s.id; if (ok(s)) delete tries[k]; else if (complete) tries[k] = { n: ((tries[k] || {}).n || 0) + 1, at: NOW }; } };
const timed = async (budget, run) => { const t = Date.now(); await run(); return Date.now() - t < budget * 0.9; };
const curatedCount = Object.fromEntries(vm.runInNewContext(catalog + ";CATALOG.map(c => [c.id, c.systems.length])"));
const crawl = await importSystems(known, curatedCount);
catalog += "\nconst IMPORTS = " + JSON.stringify(crawl.list) + ";" + `
{
  const slug = t => t.toLowerCase().replace(/ı/g,"i").normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
  const all = CATALOG.flatMap(x => x.systems), ids = new Set(all.map(s => s.id));
  const names = new Set(all.flatMap(s => [slug(s.name), slug(s.wiki || s.name)]));
  for (const x of IMPORTS) {
    const c = CATALOG.find(k => k.id === x.cat), short = slug(x.name), full = slug(x.wiki);
    if (!c || !short || names.has(short) || names.has(full)) continue;
    names.add(short); names.add(full);
    let id = full.slice(0, 70) || short;
    while (ids.has(id)) id += "-2";
    ids.add(id);
    c.systems.push({ id, name: x.name, country: x.country, year: null, maker: "", role: x.role, wiki: x.wiki, qid: x.qid, thumb: x.thumb, sources: ["https://en.wikipedia.org/wiki/" + encodeURIComponent(x.wiki.replace(/ /g, "_"))] });
  }
}
`;
// Wikidata'daki yaygın ülke adları sitedeki kısa adlarla eşlenir.
const COUNTRY_NAMES = { "Amerika Birleşik Devletleri": "ABD", "Sovyetler Birliği": "SSCB", "Birleşik Arap Emirlikleri": "BAE" };
ctx.applyEdits = applyEdits;
ctx.EDITS = JSON.parse(fs.readFileSync("data/edits.json", "utf8"));
catalog += "\napplyEdits(CATALOG, EDITS);\n";
vm.runInContext(catalog + fs.readFileSync("src/core.js", "utf8") + ";this.DB=DB;this.U=U", ctx);
const { DB, U } = ctx;

const seen = new Set();
for (const s of DB.systems) {
  if (!/^[a-z0-9-]+$/.test(s.id) || seen.has(s.id)) throw new Error("Geçersiz veya tekrarlanan id: " + s.id);
  if (!s.name || !s.country || (!s.sources.length && !s.added)) throw new Error("Eksik zorunlu alan: " + s.id);
  seen.add(s.id);
}

// data/remove.txt: sistem olmayan kayıtlar atılır. data/nophoto.txt: makale görseli yanlış olanlar.
const names = f => new Set(fs.readFileSync(f, "utf8").split("\n").map(l => l.trim()).filter(l => l && !l.startsWith("#")));
const unwanted = names("data/remove.txt"), strict = names("data/nophoto.txt");
const dropped = new Set(DB.systems.filter(s => unwanted.has(s.name) && !s.added).map(s => s.wiki));
DB.systems.splice(0, DB.systems.length, ...DB.systems.filter(s => !unwanted.has(s.name) || s.added));
DB.systems.forEach(s => { if (strict.has(s.name)) s.strict = true; });
// Görseli olmayan sistemler yayından çıkarılır.
DB.systems.forEach(s => { s.query = U.query(s); });
const active = DB.systems.filter(s => !s.off);
// Daha önce indirilen açıklama ve Wikidata bilgileri yeniden kullanılır.
for (const s of active) {
  const old = s.wiki && known[s.wiki];
  if (!old) continue;
  if (!s.about && old.text) { s.text = old.text; Object.assign(s, old.text); }
  if (old.extra && old.extra.v === 2) s.extra = old.extra;
  if (old.ops) s.ops = old.ops;
  if (old.box) s.box = old.box;
  s.qid = s.qid || old.qid;
}
const askedImg = active.filter(s => !s.img && !waiting("g", s));
const { found, errors } = await findImages(askedImg);
mark("g", askedImg, x => found.has(x.id), errors === 0);
// Görsel araması bu kez sonuç vermezse önceki yayındaki görsel kullanılır (yanlış işaretlenenler hariç).
for (const s of active) {
  const before = s.wiki && ((known[s.wiki] || {}).imgs || {})[s.id];
  if (before && !s.strict && !s.img && !found.has(s.id)) found.set(s.id, before);
}
active.filter(s => s.img).forEach(s => found.set(s.id, { src: s.img, ...s.credit }));
// Aynı görseli kullanan toplu kayıt, elle yazılan bir sistemin kopyasıdır (yönlendirme maddeleri).
const curated = new Set(active.filter(s => !s.thumb && found.has(s.id)).map(s => found.get(s.id).src));
active.filter(s => s.thumb && curated.has((found.get(s.id) || {}).src)).forEach(s => found.delete(s.id));
// Elle yazılanlar önce işlenir.
// Önceki yayınlarda "…" ile kesilmiş açıklamalar tam metinle yeniden alınır.
active.forEach(s => { if (s.wiki && /…$/.test(s.about || "")) { delete s.about; delete s.text; delete s.aboutSource; } });
const needText = active.filter(s => found.has(s.id) && !s.about).sort((a, b) => !!a.thumb - !!b.thumb);
const askedText = needText.filter(s => !waiting("t", s));
mark("t", askedText, x => x.about, await timed(180e3, () => findText(askedText)));
needText.filter(s => s.about && s.aboutSource).forEach(s => { s.text = { about: s.about, aboutLang: s.aboutLang, aboutSource: s.aboutSource }; });
const askedExtra = active.filter(s => found.has(s.id) && s.about && !s.extra && !waiting("e", s)).sort((a, b) => !!a.thumb - !!b.thumb);
mark("e", askedExtra, x => x.extra, await timed(90e3, () => enrich(askedExtra, name => COUNTRY_NAMES[name] || "")));
// Kullanan ülkeler; önceki yayında bulunanlar yeniden indirilmez.
const askedOps = active.filter(s => found.has(s.id) && s.about && s.wiki && (!s.box || s.box.v !== BOX) && !waiting("o", s)).sort((a, b) => !!a.thumb - !!b.thumb);
mark("o", askedOps, x => x.box && x.box.v === BOX, await timed(240e3, () => findOperators(askedOps)));
// Yalnızca boş alanlar doldurulur; elle yazılan ve panelden girilen bilgi önceliklidir.
for (const s of active) {
  const x = s.extra;
  if (x) {
  if (!s.year && x.year) Object.assign(s, { year: x.year, yearLabel: x.yearLabel });
  s.maker = s.maker || x.maker || "";
  s.range = s.range || x.range || "";
  if (!(s.users || []).length && x.users) s.users = x.users;
  s.specs = { ...x.specs, ...s.specs };
  }
}
// Hâlâ boş olan alanlar Wikipedia bilgi kutusundan doldurulur.
for (const s of active) {
  const b = s.box;
  if (!b) continue;
  if (!s.year && b.year) s.year = b.year;
  s.maker = s.maker || b.maker || "";
  s.range = s.range || b.range || "";
  s.specs = { ...b.specs, ...s.specs };
}
// Kaynağı elle doğrulanmış bilgiler her şeyden önceliklidir (panel düzenlemeleri hariç).
applyFacts(DB.systems, fs.readFileSync("data/facts.txt", "utf8"), ctx.EDITS.systems || {});
// Elle yazılan kısa listeler tam listeyle birleştirilir.
for (const s of active) if (s.ops && s.ops.length) s.users = [...new Set([...(s.users || []), ...s.ops])];
// Ülke olmayan kullanıcılar (filo, tugay, hava kuvvetleri birimi vb.) ayıklanır.
const NOT_COUNTRY = /\d|\b(squadron|brigade|brigades|regiment|battalion|division|command|school|corps|group|wing|fleet|flotilla|guard|police|marines?|air force|army|navy|forces?|service|militia|rebels?|front|movement|unit|base|academy|university|company|team|patrol|detachment|force|defen[cs]e|ministry|gendarmerie|special|airborne|infantry|artillery|helicopter|saaf|rnoaf|raf|usaf)\b/i;
for (const s of active) if (s.users) s.users = s.users.filter(u => !NOT_COUNTRY.test(u));
const fixed = repair(active);
// Görseli veya açıklaması olmayan ve 1900 öncesine ait sistem yayınlanmaz.
const old = new Set(DB.systems.filter(isOld).map(s => s.id));
DB.systems.forEach(s => { if (s.off || !s.about || old.has(s.id)) found.delete(s.id); });
const audit = prune(DB.systems, found, new Set(Object.keys(ctx.EDITS.systems || {})));
const removed = new Set(audit.removed.map(s => s.wiki));
console.log(`Denetim: ${fixed} sistemde metin düzeltildi, ${audit.wrongPhoto} yanlış fotoğraflı ve ${audit.duplicates} yinelenen sistem çıkarıldı.`);
// Kaynak sorunu yüzünden sayı belirgin düşerse eski site yayında kalır.
// Kategori sınırı yüzünden bilerek çıkarılanlar düşüş sayılmaz.
const kept = new Set(crawl.list.map(x => x.wiki));
const oldTitles = new Set(DB.systems.filter(s => old.has(s.id)).map(s => s.wiki));
const before = Object.entries(known).filter(([k, x]) => !x.old && !x.out && !oldTitles.has(k) && !removed.has(k) && !dropped.has(k) && (!x.cat || kept.has(k))).length;
if (before && found.size < before * 0.8) throw new Error(`Sistem sayısı düştü: ${before} → ${found.size}`);
if (found.size < active.length * 0.25) throw new Error("Açıklama/görsel kaynaklarına ulaşılamadı: " + found.size);
// Yönetim panelinin okuduğu durum ve sistem listesi. Panelden eklenenler eksik olsa da görünür.
const listed = DB.systems.filter(s => found.has(s.id) || s.off || s.added);
const admin = {
  stats: { built: new Date().toISOString(), published: found.size, crawl: crawl.report, audit: { fixed, wrongPhoto: audit.wrongPhoto, duplicates: audit.duplicates }, off: DB.systems.filter(s => s.off).length, errors, announcement: String((ctx.EDITS.settings || {}).announcement || "") },
  categories: DB.categories.map(c => ({ id: c.id, name: c.name })),
  systems: listed.map(s => {
    const img = found.get(s.id);
    return { id: s.id, added: s.added, hidden: s.off || undefined, name: s.name, country: s.country, year: s.year || "", maker: s.maker || "", role: s.role || "", range: s.range || "", about: s.thumb ? "" : s.about || "", wiki: s.wiki || "", sources: s.sources.slice(0, 1),
      img: img ? img.src : s.img || "", credit: img ? { by: img.by, license: img.license, page: img.page } : {}, featured: !!s.featured, category: s.category, status: s.off ? "Elle gizlendi" : img ? "Yayında" : "Yayınlanmadı (görsel veya açıklama yok)" };
  })
};
// Eski sistemler işaretlenir; tarama onları yeniden eklemez.
const store = Object.fromEntries(Object.entries(known).filter(([, x]) => x.old));
for (const title of oldTitles) if (title) store[title] = { old: 1 };
store["#tarama"] = { old: 1, round: importSystems.ROUND };
store["#denendi"] = { old: 1, t: tries };
// O an yayınlanamayan toplu kayıtlar da saklanır: katalog dondurulduğu için silinirse bir daha gelmez.
for (const s of DB.systems) {
  if (s.thumb && s.wiki && !found.has(s.id) && !oldTitles.has(s.wiki))
    store[s.wiki] = { qid: s.qid, text: s.text, extra: s.extra, ops: s.ops, box: s.box, cat: s.category, role: s.role, name: s.name, wiki: s.wiki, country: s.country, thumb: s.thumb, out: 1 };
  if (!s.wiki || !found.has(s.id)) continue;
  // Aynı maddeyi paylaşan sistemlerin görselleri kimliğe göre birlikte saklanır.
  const image = found.get(s.id), imgs = { ...(store[s.wiki] || {}).imgs, [s.id]: { src: image.src, page: image.page, by: image.by, license: image.license, file: image.file } };
  store[s.wiki] = { qid: s.qid, text: s.text, extra: s.extra, ops: s.ops, box: s.box, imgs };
  if (s.thumb) {
    const { src, page, by, license, file } = found.get(s.id);
    Object.assign(store[s.wiki], { cat: s.category, role: s.role, name: s.name, wiki: s.wiki, country: s.country, thumb: { src, page, by, license, file } });
  }
}
// Önceki yayında olup bu yayında olmayanlar denetim sayfasında listelenir.
const gone = DB.systems.filter(s => !found.has(s.id) && s.wiki && known[s.wiki] && !known[s.wiki].old && !known[s.wiki].out).map(s => s.name);
const published = DB.categories.map(c => ({ id: c.id, name: c.name, group: c.group, systems: DB.systems.filter(s => s.category === c.id && found.has(s.id)).map(s => {
  const { src, page, by, license } = found.get(s.id);
  return { ...s, query: undefined, strict: undefined, img: src, credit: { page, by, license } };
}) })).filter(c => c.systems.length);
DB.categories.splice(0, DB.categories.length, ...published);
DB.systems.splice(0, DB.systems.length, ...published.flatMap(c => c.systems.map(s => ({ specs: {}, users: [], sources: [], ...s, category: c.id }))));
const drop = { box: undefined, ops: undefined, extra: undefined, text: undefined, qid: undefined, about: undefined, aboutLang: undefined, aboutSource: undefined, thumb: undefined, credit: undefined, wiki: undefined, sources: undefined };
const data = "const CATALOG = " + JSON.stringify(published.map(c => ({ ...c, systems: c.systems.map(s => ({ ...s, ...drop })) }))) + ";";
const byCategory = new Map(), byCountry = new Map();
for (const s of DB.systems) for (const [map, key] of [[byCategory, s.category], [byCountry, s.country]]) (map.get(key) || map.set(key, []).get(key)).push(s);

const icons = {
  "": "M3 11l9-8 9 8M5 10v10h14V10",
  kategoriler: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  ara: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5",
  karsilastir: "M8 4v16M16 4v16M3 8h5M16 16h5",
  favoriler: "M12 3l2.7 5.8 6.3.7-4.7 4.3 1.3 6.2L12 16.9 6.4 20l1.3-6.2L3 9.5l6.3-.7z"
};
const nav = [["", "Keşfet"], ["kategoriler", "Kategoriler"], ["ara", "Ara"], ["karsilastir", "Karşılaştır"], ["favoriler", "Favoriler"]]
  .map(([p, t]) => `<a href="/#/${p}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[p]}"/></svg>${t}</a>`).join("");

const notice = String((ctx.EDITS.settings || {}).announcement || "").slice(0, 200);
const page = (title, description, main, scripts, head = "") => `<!doctype html>
<html lang="tr"><head><meta charset="utf-8">${head}
<script>try{document.documentElement.dataset.theme=localStorage.getItem("theme")||(matchMedia("(prefers-color-scheme: light)").matches?"light":"dark");var z=localStorage.getItem("ts");if(z)document.documentElement.style.setProperty("--tz",z/100);if(localStorage.getItem("plain")==="1")document.documentElement.classList.add("plain")}catch(e){}</script>
<link rel="apple-touch-icon" href="/icon.png"><link rel="icon" href="/icon.png"><link rel="manifest" href="/manifest.json"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="MilTech"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${U.esc(title)}</title>
<meta name="description" content="${U.esc(description)}">
<link rel="stylesheet" href="/style.css"></head>
<body><header class="top"><a class="brand" href="/">MilTech <span>Encyclopedia</span></a><button type="button" data-theme-toggle aria-label="Temayı değiştir"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/></svg></button></header>
${notice ? `<p class="notice">${U.esc(notice)}</p>` : ""}
${main}
<nav class="tabs">${nav}</nav>
<footer><p>Kamuya açık kaynaklardan derlenmiş eğitim amaçlı bilgiler. Satış veya kullanım talimatı içermez. Fotoğraflar Wikimedia Commons'tan (özgür lisanslı); yazar ve lisans bilgisi sistem sayfasında.</p><p>${PAGES.map(([p, t]) => `<a href="/${p}">${t}</a>`).join(" · ")}</p></footer>
${scripts}
</body></html>
`;
const ADS = JSON.parse(fs.readFileSync("data/ads.json", "utf8"));
const adsOn = /^ca-pub-\d+$/.test(ADS.client || "");
const js = (...files) => (adsOn ? `<script>window.ADS=${JSON.stringify({ client: ADS.client, slot: /^\d+$/.test(ADS.slot || "") ? ADS.slot : "" })}</script>` : "") + files.concat(adsOn ? ["ads.js"] : []).map(f => `<script src="/${f}"></script>`).join("");

fs.rmSync("dist", { recursive: true, force: true });
fs.mkdirSync("dist");
for (const f of fs.readdirSync("assets")) fs.copyFileSync("assets/" + f, "dist/" + f);
fs.writeFileSync("dist/systems.js", data);
fs.writeFileSync("dist/admin.json", JSON.stringify(admin));
cache.save("dist", store);
for (const f of fs.readdirSync("styles")) fs.copyFileSync("styles/" + f, "dist/" + f);
for (const f of fs.readdirSync("src")) fs.copyFileSync("src/" + f, "dist/" + f);

fs.writeFileSync("dist/index.html", page("MilTech Encyclopedia | Askeri Teknoloji Ansiklopedisi", "MilTech Encyclopedia, askeri teknolojiler (military technology) için kaynaklı Türkçe ansiklopedi: tanklar, uçaklar, silahlar, gemiler, İHA'lar.",
  `<main id="app" tabindex="-1"></main>`, js("systems.js", "core.js", "countries.js", "features.js", "views.js", "router.js"),
  `<meta name="google-site-verification" content="VuA554ItKFFL8KtqPFdqNiZYxZpXhXEXVnUlB8yioK8" />`));

for (const s of DB.systems) {
  const rows = [["Üretici", U.val(s.maker)], ["Ülke", U.val(s.country)], [s.yearLabel || "Hizmete giriş", U.val(s.year)], ["Kullanım amacı", U.val(s.role)], ["Kamuya açık menzil", U.val(s.range)],
    ...Object.entries(s.specs).map(([k, v]) => [U.esc(k), U.val(v)]),
    ["Kullanıcı ülkeler", s.users.length && !(s.extra && s.extra.users === s.users) ? U.val(s.users.join(", ")) + (s.usersNote ? ` (${U.esc(s.usersNote)})` : " (liste eksik olabilir)") : ""]];
  const peers = byCategory.get(s.category), at = peers.findIndex(x => x.id === s.id);
  const link = (x, label) => `<a href="/sistem-${x.id}"><small>${label}</small>${U.esc(x.name)}</a>`;
  const facts = [["Ülke", s.country], [s.yearLabel || "Hizmete giriş", s.year], ["Menzil", s.range]].filter(f => f[1]);
  // Zaten bilinen verilerden türetilen ek satırlar (yeni bilgi uydurulmaz).
  const extra = [["Kategori", U.esc(U.cat(s.category))], ["Aradan geçen süre", s.year ? `${new Date().getFullYear() - s.year} yıl` : ""], ["Bilinen kullanıcı sayısı", s.users.length ? `${s.users.length} ülke` : ""], ["Kategorideki sırası", `${at + 1} / ${peers.length}`]];
  // Bilgi kartı: bilinmeyen alanlar da görünür (değer uydurulmaz, "Bilinmiyor" yazılır).
  const known = [...rows, ...extra];
  const local = [];
  for (const x of byCountry.get(s.country)) { if (x.category !== s.category) local.push(x); if (local.length === 6) break; }
  // Aynı dönemde (±3 yıl) hizmete giren, farklı türden sistemler.
  const same = s.maker ? DB.systems.filter(x => x.id !== s.id && x.maker === s.maker && x.about).slice(0, 6) : [];
  const era = s.year ? DB.systems.filter(x => x.year && x.category !== s.category && Math.abs(x.year - s.year) <= 3).sort((a, b) => Math.abs(a.year - s.year) - Math.abs(b.year - s.year) || a.name.length - b.name.length).slice(0, 6) : [];
  const main = `<main><a class="crumb" href="/#/kategoriler/${s.category}">‹ ${U.cat(s.category)}</a>
<div class="cover${U.key(s.category) === "arms" ? " contain" : ""}" style="--bg:url(&quot;${U.esc(s.img)}&quot;)"><img src="${U.esc(s.img)}" alt="${U.esc(s.name)}">
<div class="lead"><h1>${U.esc(s.name)}</h1><p>${U.esc(s.role || "")}</p></div></div>
<p class="credit">Görsel: ${U.esc([s.credit.by, s.credit.license].filter(Boolean).join(", ") || "Wikimedia Commons")}. <a href="${U.esc(s.credit.page)}" target="_blank" rel="noopener">Kaynak ve lisans</a></p>
<div class="facts">${facts.map(([k, v]) => `<div><b>${U.esc(v)}</b><span>${k}</span></div>`).join("")}</div>
<p lang="${s.aboutLang || "tr"}">${U.esc(s.about)}</p>
${s.aboutSource ? `<p class="src">Açıklama: <a href="${U.esc(s.aboutSource)}" target="_blank" rel="noopener">Wikipedia</a>, CC BY-SA 4.0${s.aboutLang === "en" ? " (İngilizce)" : ""}</p>` : ""}
<p class="actions"><button type="button" class="primary" data-fav="${s.id}">☆ Favorilere ekle</button><a class="btn" href="/#/karsilastir/${s.id}">Karşılaştır</a>${peers.length > 1 ? `<a class="btn" href="/#/karsilastir/${s.id},${peers[(at + 1) % peers.length].id}">Benzeriyle karşılaştır</a>` : ""}<button type="button" data-share>Paylaş</button><button type="button" onclick="print()">Yazdır / PDF</button></p>
<details class="complain" data-report="${s.id}"><summary>Hata bildir</summary><p class="actions"><button type="button" value="image">Görsel yanlış</button><button type="button" value="info">Bilgi yanlış</button><button type="button" value="missing">Bilgi eksik</button></p></details>
<section id="more"></section>
${s.year ? `<div class="yline" aria-label="Hizmete giriş yılı ${s.year}"><span>1900</span><i><b style="left:${Math.min(100, Math.max(0, (s.year - 1900) / 126 * 100)).toFixed(1)}%"></b></i><span>2026</span><em>${s.year}</em></div>` : ""}
<h2>Bilgi kartı</h2><dl class="info">${known.map(([k, v]) => `<div${k === "Kullanıcı ülkeler" ? ' id="users-summary"' : ""}><dt>${k}</dt><dd>${v || '<span class="na">Bilinmiyor</span>'}</dd></div>`).join("")}</dl>
<h2>Kaynakça</h2>${s.sources.map(u => `<p class="src"><a href="${U.esc(u)}" target="_blank" rel="noopener">${U.esc(u)}</a></p>`).join("")}<small>Erişim: Aralık 2026</small>
<div class="pager">${link(peers[(at + peers.length - 1) % peers.length], "Önceki")}${link(peers[(at + 1) % peers.length], "Sonraki")}</div>
<h2>Benzer sistemler</h2>${U.cards([...peers.slice(at + 1), ...peers.slice(0, at)].slice(0, 6))}
${era.length ? `<h2>Aynı dönemde (${s.year - 3}–${s.year + 3})</h2>${U.cards(era)}` : ""}
${same.length ? `<h2>${U.esc(s.maker)}: diğer sistemleri</h2>${U.cards(same)}` : ""}
${local.length ? `<h2>${U.esc(s.country)}: diğer sistemler</h2>${U.cards(local.slice(0, 6))}` : ""}</main>`;
  const info = JSON.stringify({ name: s.name, wiki: (s.wiki || "").replace(/_/g, " "), described: true, users: s.users }).replace(/</g, "\\u003c");
  const img = `<script>loadDetails(${info}, document.querySelector("#more"));</script>`;
  fs.writeFileSync(`dist/sistem-${s.id}.html`, page(`${s.name} özellikleri | MilTech Encyclopedia`, s.about || `${s.name} (${s.country}): temel bilgiler ve kaynak.`, main,
    js("systems.js", "core.js", "features.js", "countries-tr.js", "operators.js", "sources.js", "extras.js", "details.js") + img));
}

for (const [name, title, description, content] of PAGES)
  fs.writeFileSync(`dist/${name}.html`, page(`${title} | MilTech Encyclopedia`, description, `<main><h1>${title}</h1>${content}</main>`, js("features.js")));

report(DB.systems, found, U, page, (name, html) => fs.writeFileSync(`dist/${name}.html`, html), gone);
// Boş açıklama veya "undefined" içeren sayfa yayınlanmaz.
const broken = DB.systems.filter(s => !s.about || !s.name || !s.country || !s.img);
if (broken.length) throw new Error("Eksik sayfa: " + broken.length + " " + broken[0].id);
const urls = ["/", ...PAGES.map(([p]) => "/" + p), ...DB.systems.map(s => `/sistem-${s.id}`)];
fs.writeFileSync("dist/sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `<url><loc>${BASE}${u}</loc></url>`).join("\n")}\n</urlset>\n`);
if (adsOn) fs.writeFileSync("dist/ads.txt", `google.com, ${ADS.client.replace("ca-", "")}, DIRECT, f08c47fec0942fa0\n`);
fs.writeFileSync("dist/robots.txt", `User-agent: *\nAllow: /\nDisallow: /admin\nSitemap: ${BASE}/sitemap.xml\n`);
console.log(`Yayında ${DB.systems.length} sistem. Arama hatası: ${errors}.`);
})().catch(e => { console.error(e); process.exit(1); });
