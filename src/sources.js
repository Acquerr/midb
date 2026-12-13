// Ek kaynaklar: Wikidata (ölçüler ve temel bilgiler) ve Türkçe Wikipedia bilgi kutusu.
// Wikidata özelliği → satır adı.
const CLAIMS = { P137: "Kullananlar", P495: "Menşe", P176: "Üretici", P287: "Tasarımcı", P606: "İlk uçuş", P729: "Hizmete giriş", P730: "Hizmetten çekilme", P1092: "Üretilen adet", P2067: "Ağırlık", P2043: "Uzunluk", P2049: "Genişlik", P2048: "Yükseklik", P2050: "Kanat açıklığı", P2052: "Azami hız", P2073: "Menzil", P520: "Silahlar", P516: "Motor", P607: "Kullanıldığı savaşlar" };
// Wikidata birim kimlikleri.
const UNITS = { Q11570: "kg", Q191118: "ton", Q11573: "m", Q174789: "mm", Q174728: "cm", Q828224: "km", Q180154: "km/sa", Q182429: "m/s", Q128822: "knot", Q3710: "ft", Q100995: "lb", Q253276: "mil", Q218593: "inç" };
// Türkçe bilgi kutusundaki farklı adlar, sitedeki satır adlarıyla eşlenir.
const TR_LABELS = { "tür": "Tür", "tip": "Tür", "menşei": "Menşe", "menşe ülke": "Menşe", "üreten ülke": "Menşe", "servis süresi": "Hizmet süresi", "hizmette": "Hizmet süresi", "kullanıcılar": "Kullananlar", "kullanan": "Kullananlar", "savaşlar": "Kullanıldığı savaşlar", "tasarımcı": "Tasarımcı", "tasarlayan": "Tasarımcı", "üretici": "Üretici", "üretim tarihi": "Üretim yılları", "üretildiği tarih": "Üretim yılları", "sayı": "Üretilen adet", "üretim sayısı": "Üretilen adet", "ağırlık": "Ağırlık", "uzunluk": "Uzunluk", "genişlik": "Genişlik", "yükseklik": "Yükseklik", "mürettebat": "Mürettebat", "kalibre": "Kalibre", "çap": "Kalibre", "fişek": "Fişek", "zırh": "Zırh", "ana silah": "Ana silah", "motor": "Motor", "menzil": "Menzil", "hız": "Hız", "azami hız": "Azami hız", "etkili menzil": "Etkili menzil", "atış hızı": "Atış hızı" };

async function wiki(host, params) {
  const res = await fetch(`https://${host}/w/api.php?format=json&origin=*&` + new URLSearchParams(params));
  return res.json();
}
const parsePage = async (title, host = "en.wikipedia.org") => (await wiki(host, { action: "parse", redirects: 1, prop: "text|langlinks|properties", page: title })).parse;
const toDoc = page => new DOMParser().parseFromString(page.text["*"], "text/html");

// Wikidata'daki bilgiler { özellik: [değerler] }; adlar varsa Türkçe etiketleriyle.
async function wikidata(page) {
  const id = ((page.properties || []).find(p => p.name === "wikibase_item") || {})["*"];
  if (!id) return { id: "", values: {} };
  const claims = ((await wiki("www.wikidata.org", { action: "wbgetentities", ids: id, props: "claims" })).entities[id] || {}).claims || {};
  const read = p => {
    const list = (claims[p] || []).filter(c => c.rank !== "deprecated");
    const best = list.filter(c => c.rank === "preferred");
    return (best.length ? best : list).map(c => ((c.mainsnak || {}).datavalue || {}).value).filter(Boolean);
  };
  const ids = [...new Set(Object.keys(CLAIMS).flatMap(read).map(v => v.id).filter(Boolean))].slice(0, 50);
  const names = ids.length ? (await wiki("www.wikidata.org", { action: "wbgetentities", ids: ids.join("|"), props: "labels", languages: "tr|en" })).entities : {};
  const label = i => { const l = (names[i] || {}).labels || {}; return ((l.tr || l.en) || {}).value; };
  const text = (v, p) => {
    if (v.id) return label(v.id) && (COUNTRY_TR.get(label(v.id)) || label(v.id));
    if (v.time) return (v.time.match(/^\+(\d{4})/) || [])[1];
    if (v.amount === undefined) return "";
    const unit = UNITS[String(v.unit).split("/").pop()];
    // Birimi bilinmeyen ölçü gösterilmez; yalnızca adet birimsizdir.
    return unit || p === "P1092" ? Number(v.amount).toLocaleString("tr", { maximumFractionDigits: 2 }) + (unit ? " " + unit : "") : "";
  };
  const values = {};
  for (const p of Object.keys(CLAIMS)) {
    const list = [...new Set(read(p).map(v => text(v, p)).filter(Boolean))].slice(0, 8);
    if (list.length) values[p] = list;
  }
  return { id, values };
}
