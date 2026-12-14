// Yayından önce tüm sistemler denetlenir: bozuk metin, olanaksız yıl, yanlış ya da yinelenen fotoğraf.
const NOW = new Date().getFullYear();
const EMPTY = /^(undefined|null|nan|none|unknown|bilinmiyor|n\/a|-|—|\?|Q\d+|https?:\/\/\S+)$/i;
// Fotoğraf adında bunlar geçiyorsa ve sistemin adında yoksa fotoğraf sistemi göstermiyordur.
const WRONG_PHOTO = /cockpit|\bengine\b|memorial|\bgrave\b|cemetery|plaque|portrait|logo|emblem|insignia|patch|coat.of.arms|flag.of|signature|\bstamp\b|cartridges?|ammunition|blueprint|three.view|3-view/i;

function clean(value) {
  if (typeof value !== "string") return value;
  const text = value
    .replace(/<[^>]*>/g, " ").replace(/\{\{[^{}]*\}\}/g, " ").replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, "$1")
    .replace(/\[(\d+|kaynak belirtilmeli|citation needed|note \d+)\]/gi, "").replace(/&nbsp;| /g, " ")
    // Okunuşlar ayıklanınca kalan boş ayraçlar: "( )", "( ; )", "(, 1949)".
    .replace(/\(\s*[;,:]?\s*\)/g, "").replace(/\(\s*[;,:]\s*/g, "(").replace(/\s+([,.;:])/g, "$1").replace(/\s{2,}/g, " ").trim();
  return EMPTY.test(text) ? "" : text;
}
// Metinleri ve yılı düzeltir; değişen sistem sayısını döndürür.
function repair(systems) {
  let fixed = 0;
  for (const s of systems) {
    const snapshot = () => JSON.stringify([s.about, s.maker, s.role, s.range, s.year, s.specs, s.users]);
    const before = snapshot();
    for (const f of ["about", "maker", "role", "range"]) if (s[f]) s[f] = clean(s[f]);
    if (s.year && !(Number.isInteger(Number(s.year)) && s.year <= NOW + 1)) Object.assign(s, { year: null, yearLabel: undefined });
    s.specs = Object.fromEntries(Object.entries(s.specs || {}).map(([k, v]) => [k, clean(v)]).filter(([, v]) => v !== "" && v != null));
    if (s.users) s.users = [...new Set(s.users.map(clean).filter(Boolean))];
    if (snapshot() !== before) fixed++;
  }
  return fixed;
}
// found: yayınlanacak sistem → fotoğraf. keep: panelden elle düzenlenen kimlikler (dokunulmaz).
function prune(systems, found, keep) {
  const report = { wrongPhoto: 0, duplicates: 0, removed: [] };
  const drop = (s, kind) => { found.delete(s.id); report[kind]++; report.removed.push(s); };
  const live = systems.filter(s => found.has(s.id) && !s.added && !keep.has(s.id));
  for (const s of live) {
    const file = decodeURIComponent(String(found.get(s.id).file || found.get(s.id).page || found.get(s.id).src).split("/").pop()).replace(/_/g, " ");
    const word = file.match(WRONG_PHOTO);
    if (s.thumb && word && !s.name.toLowerCase().includes(word[0].toLowerCase())) drop(s, "wrongPhoto");
  }
  // Aynı Wikidata kaydı ya da aynı fotoğrafı taşıyan yakın adlı kayıt: sistem iki kez girmiştir.
  // Dörtten fazla sistemin paylaştığı fotoğraf ise genel bir görseldir, sistemi göstermez.
  // Elle yazılan kayıt, sonra kısa adlı olan korunur.
  const plain = name => name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  const order = systems.filter(s => found.has(s.id)).sort((a, b) => !!a.thumb - !!b.thumb || a.name.length - b.name.length);
  const shared = new Map(), qids = new Set();
  for (const s of order) {
    const src = found.get(s.id).src, same = shared.get(src) || shared.set(src, []).get(src), name = plain(s.name);
    const twin = same.some(other => name.includes(other) || other.includes(name)) || (s.qid && qids.has(s.qid));
    const editable = s.thumb && !s.added && !keep.has(s.id);
    if (editable && twin) drop(s, "duplicates");
    else if (editable && same.length >= 4) drop(s, "wrongPhoto");
    else { same.push(name); if (s.qid) qids.add(s.qid); }
  }
  return report;
}
module.exports = { clean, repair, prune };
