// Açıklaması olmayan sistemlere yayın sırasında Wikipedia giriş metni eklenir (CC BY-SA 4.0).
const { api, getJson, MILITARY, NOT_A_SYSTEM, sleep } = require("./find-images.js");
const TR = process.env.WIKI_TR_API || "https://tr.wikipedia.org/w/api.php";
const WIKI = process.env.WIKI_API || "https://en.wikipedia.org/w/api.php";

// Başlıkları 20'şer sorgular; yönlendirmeleri izleyip istenen başlık → sayfa eşlemesi döndürür.
async function pages(base, titles, params) {
  const result = new Map();
  let at = 0;
  const deadline = Date.now() + 3 * 60e3;
  await Promise.all(Array.from({ length: 4 }, async () => { while (at < titles.length && Date.now() < deadline) {
    const i = at; at += 20;
    const part = titles.slice(i, i + 20), found = new Map(), moved = new Map();
    try {
    let next = {};
    do {
      const data = await api(base, { redirects: 1, titles: part.join("|"), ...params, ...next });
      const q = data.query || {};
      [...(q.normalized || []), ...(q.redirects || [])].forEach(x => moved.set(x.from, x.to));
      Object.values(q.pages || {}).forEach(p => found.set(p.title, { ...found.get(p.title), ...p }));
      next = data.continue;
    } while (next);
    } catch (e) { /* bu paket sonraki yayında tamamlanır */ }
    for (const asked of part) {
      let title = asked;
      for (let n = 0; n < 3 && moved.has(title); n++) title = moved.get(title);
      if (found.has(title)) result.set(asked, found.get(title));
    }
    await sleep(100);
  } }));
  return result;
}
// İlk iki paragraf, en fazla ~600 karakter, cümle sonunda kesilir.
function shorten(text) {
  const t = String(text || "").split("\n").map(x => x.trim()).filter(Boolean).slice(0, 2).join(" ");
  if (t.length <= 600) return t;
  const cut = t.slice(0, 600), end = cut.lastIndexOf(". ");
  return end > 200 ? cut.slice(0, end + 1) : cut.replace(/\s+\S*$/, "") + "…";
}

module.exports = async function findText(systems) {
  const need = systems.filter(s => !s.about && s.wiki);
  const titles = [...new Set(need.map(s => s.wiki.replace(/_/g, " ")))];
  const extract = { prop: "extracts|description", exintro: 1, explaintext: 1, exlimit: 20 };
  const en = await pages(WIKI, titles, { ...extract, prop: "extracts|description|langlinks", lllang: "tr", lllimit: 500 });
  const trTitle = p => ((p.langlinks || [])[0] || {})["*"];
  const tr = await pages(TR, [...new Set([...en.values()].map(trTitle).filter(Boolean))], { prop: "extracts", exintro: 1, explaintext: 1, exlimit: 20 });
  for (const s of need) {
    const p = en.get(s.wiki.replace(/_/g, " "));
    // Askeri bir konu olmayan sayfa (aynı adlı başka şey) kullanılmaz.
    if (!p || !p.description || !MILITARY.test(p.description) || NOT_A_SYSTEM.test(p.description)) continue;
    const turkish = shorten((tr.get(trTitle(p)) || {}).extract);
    const text = turkish.length > 60 ? turkish : shorten(p.extract);
    if (text.length <= 60) continue;
    const lang = turkish.length > 60 ? "tr" : "en", title = lang === "tr" ? trTitle(p) : p.title;
    Object.assign(s, { about: text, aboutLang: lang, aboutSource: `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}` });
  }
};
