// Boş kalan yıl, üretici, ölçü ve kullanan ülke alanlarını Wikidata'dan doldurur.
const { api, sleep } = require("./find-images.js");
const WIKI = process.env.WIKI_API || "https://en.wikipedia.org/w/api.php";
const DATA = process.env.WIKIDATA_API || "https://www.wikidata.org/w/api.php";
const UNITS = { Q11570: "kg", Q191118: "ton", Q11573: "m", Q174789: "mm", Q174728: "cm", Q828224: "km", Q180154: "km/sa", Q182429: "m/s", Q128822: "knot", Q3710: "ft", Q100995: "lb", Q253276: "mil", Q218593: "inç" };
const SPECS = { P2067: "Ağırlık", P2386: "Çap", P2043: "Uzunluk", P2049: "Genişlik", P2048: "Yükseklik", P2050: "Kanat açıklığı", P2052: "Azami hız", P1092: "Üretilen adet", P520: "Silahlar", P516: "Motor", P607: "Kullanıldığı savaşlar", P289: "Sınıf / gemi tipi" };
const YEARS = [["P729", "Hizmete giriş"], ["P606", "İlk uçuş"], ["P619", "Fırlatılma"], ["P571", "Ortaya çıkış"]];

// 50'şerlik paketler, aynı anda 4 istek; başarısız paket yayını durdurmaz.
async function batches(list, run) {
  let at = 0, errors = 0;
  const deadline = Date.now() + 90e3;
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (at < list.length && errors < 30 && Date.now() < deadline) {
      const part = list.slice(at, at += 50);
      try { await run(part); } catch (e) { errors++; }
      await sleep(100);
    }
  }));
  return errors;
}
async function claims(ids) {
  const out = new Map();
  await batches([...new Set(ids)], async part => {
    const data = await api(DATA, { action: "wbgetentities", ids: part.join("|"), props: "claims" });
    for (const [id, e] of Object.entries(data.entities || {})) out.set(id, e.claims || {});
  });
  return out;
}
async function labels(ids, languages = "tr|en") {
  const out = new Map();
  await batches([...new Set(ids)], async part => {
    const data = await api(DATA, { action: "wbgetentities", ids: part.join("|"), props: "labels", languages });
    for (const [id, e] of Object.entries(data.entities || {})) {
      const l = e.labels || {}, hit = l.tr || l.en;
      if (hit) out.set(id, hit.value);
    }
  });
  return out;
}
const values = (c, p) => (c[p] || []).filter(x => x.rank !== "deprecated").map(x => ((x.mainsnak || {}).datavalue || {}).value).filter(Boolean);

async function enrich(systems, countryName) {
  // Elle yazılan sistemlerin Wikidata kimliği madde adından bulunur.
  const missing = systems.filter(s => s.wiki && !s.qid);
  await batches([...new Set(missing.map(s => s.wiki.replace(/_/g, " ")))], async part => {
    const q = (await api(WIKI, { redirects: 1, prop: "pageprops", ppprop: "wikibase_item", titles: part.join("|") })).query || {};
    const moved = new Map([...(q.normalized || []), ...(q.redirects || [])].map(x => [x.from, x.to]));
    const ids = new Map(Object.values(q.pages || {}).map(p => [p.title, (p.pageprops || {}).wikibase_item]));
    for (const s of missing) {
      let title = s.wiki.replace(/_/g, " ");
      for (let i = 0; i < 3 && moved.has(title); i++) title = moved.get(title);
      if (ids.get(title)) s.qid = ids.get(title);
    }
  });
  const all = await claims(systems.map(s => s.qid).filter(Boolean));
  const wanted = ["P176", "P287", "P178", "P137", "P1535", ...Object.keys(SPECS)];
  const names = await labels([...all.values()].flatMap(c => wanted.flatMap(p => values(c, p).map(v => v.id).filter(Boolean))));
  const text = (v, p) => {
    if (v.id) return names.get(v.id);
    if (v.amount === undefined) return "";
    const unit = UNITS[String(v.unit).split("/").pop()];
    // Birimi bilinmeyen ölçü gösterilmez; yalnızca adet birimsizdir.
    return unit || p === "P1092" ? Number(v.amount).toLocaleString("tr", { maximumFractionDigits: 2 }) + (unit ? " " + unit : "") : "";
  };
  const list = (c, p) => [...new Set(values(c, p).map(v => text(v, p)).filter(Boolean))].slice(0, 6);
  for (const s of systems) {
    const c = all.get(s.qid);
    if (!c) continue;
    const x = { specs: {}, v: 2 };
    for (const [p, label] of YEARS) {
      const year = values(c, p).map(v => Number((String(v.time).match(/^\+(\d{4})/) || [])[1])).filter(Boolean).sort()[0];
      if (year) { x.year = year; x.yearLabel = label; break; }
    }
    x.maker = (list(c, "P176").length ? list(c, "P176") : list(c, "P287").length ? list(c, "P287") : list(c, "P178")).join(", ");
    const range = list(c, "P2073")[0];
    if (range) x.range = range;
    // "Kullanan devlet" (P1535) yalnızca bilinen ülke adlarıysa alınır; kurum adları atlanır.
    const users = [...new Set([...list(c, "P137").map(n => countryName(n) || n), ...list(c, "P1535").map(n => countryName(n)).filter(Boolean)])];
    if (users.length) x.users = users;
    for (const [p, label] of Object.entries(SPECS)) if (list(c, p).length) x.specs[label] = list(c, p).join(", ");
    s.extra = x;
  }
}
module.exports = { enrich, claims, labels, values };
