// Wikipedia bilgi kutusundan eksik alanları okur (maddenin kaynak metninden).
const NOW = new Date().getFullYear();

// "{{Infobox …}}" ve "{{Aircraft specs …}}" şablonlarındaki "ad = değer" çiftleri.
function params(source) {
  const result = {}, start = /\{\{\s*(infobox|aircraft specs)/gi;
  for (let m; (m = start.exec(source));) {
    let depth = 0, links = 0, part = "", i = m.index;
    const take = () => {
      const eq = part.indexOf("=");
      const name = part.slice(0, eq).trim().toLowerCase().replace(/[_ ]+/g, " "), value = part.slice(eq + 1).trim();
      if (eq > 0 && value && !(name in result)) result[name] = value;
      part = "";
    };
    for (; i < source.length; i++) {
      const two = source.slice(i, i + 2);
      if (two === "{{") { if (depth++) part += two; i++; }
      else if (two === "}}") { if (--depth === 0) { take(); break; } part += two; i++; }
      else if (two === "[[") { links++; part += two; i++; }
      else if (two === "]]") { links--; part += two; i++; }
      else if (source[i] === "|" && depth === 1 && !links) take();
      else part += source[i];
    }
  }
  return result;
}
// Şablon ve bağlantıları düz metne çevirir; liste maddeleri virgülle ayrılır.
function plain(value) {
  let text = String(value || "").replace(/<!--[\s\S]*?-->/g, "").replace(/<ref[^>]*\/>/gi, "").replace(/<ref[\s\S]*?<\/ref>/gi, "")
    .replace(/<br\s*\/?>/gi, ", ").replace(/\[\[(?:file|image):[^\]]*\]\]/gi, "").replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, "$1");
  for (let i = 0; i < 4; i++) text = text.replace(/\{\{([^{}]*)\}\}/g, (_, body) => {
    const [name, ...args] = body.split("|").map(x => x.trim()), n = name.toLowerCase(), values = args.filter(a => !/^[a-z _]+=/i.test(a));
    if (n === "convert" || n === "cvt") return /^(-|–|to|and|x)$/.test(values[1]) ? `${values[0]}–${values[2]} ${values[3] || ""}` : `${values[0]} ${values[1] || ""}`;
    if (/^(plainlist|flatlist|ubl|unbulleted list|hlist)$/.test(n)) return values.join(", ");
    if (/^(flag|flagcountry|flagu|nowrap|nobr|small|start date|start date and age)$/.test(n)) return n.startsWith("start") ? values[0] : values[values.length > 1 && n.startsWith("no") ? values.length - 1 : 0] || "";
    return "";
  });
  return text.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/'{2,}/g, "").split(/\n|\*/).map(t => t.trim()).filter(Boolean).join(", ")
    .replace(/\s{2,}/g, " ").replace(/,(?:\s*,)+/g, ",").replace(/,(?=\S)(?!\d)/g, ", ").replace(/^[,\s]+|[,\s]+$/g, "");
}
// Bilgi kutusu okuma kuralları değişince artırılır; eski kayıtlar yeniden indirilir.
const BOX = 4;
// Giriş metni: bilgi kutusunda olmayan yıl ve üretici için. Yalnızca açık ifadeler okunur.
const WHEN = ["(?:entered|introduced into|adopted into) (?:active |operational |military )?service", "(?:introduced|adopted|commissioned|fielded)", "(?:first flew|first flown|made its (?:first|maiden) flight)", "(?:entered (?:serial |mass )?production|produced|manufactured|built)", "(?:developed|designed)"];
const MADE = /\b(?:manufactured|produced|built|developed)(?: primarily| mainly| originally| jointly)? by (?:the )?(?:[A-Za-z-]+ (?:company|firm|manufacturer) )?\[\[([^\]|#]+)(?:\|([^\]]+))?\]\]/i;
const NOT_A_MAKER = /\b(army|navy|air force|forces|government|ministry|union|empire|republic|kingdom|states|reich|war)\b/i;
function lead(source) {
  let text = String(source).split(/\n==/)[0].replace(/<!--[\s\S]*?-->/g, "").replace(/<ref[^>]*\/>/gi, "").replace(/<ref[\s\S]*?<\/ref>/gi, "");
  for (let before; before !== text;) { before = text; text = text.replace(/\{\{[^{}]*\}\}/g, "").replace(/\{\|[^{}]*\|\}/g, ""); }
  text = text.replace(/\[\[(?:file|image):(?:[^\[\]]|\[\[[^\]]*\]\])*\]\]/gi, "");
  const found = {}, made = text.match(MADE);
  const maker = made && (made[2] || made[1]).trim();
  if (maker && /^\p{Lu}/u.test(maker) && maker.length <= 60 && !NOT_A_MAKER.test(maker)) found.maker = maker;
  const flat = text.replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, "$1").replace(/'{2,}/g, "");
  for (const verb of WHEN) {
    // "1980'ler" gibi on yıllar kesin yıl sayılmaz.
    const m = flat.match(new RegExp(`\\b${verb}\\b[^.;]{0,40}?\\b(?:in|during|since) (?:early |late |mid-)?(?:(?:January|February|March|April|May|June|July|August|September|October|November|December) )?(19\\d\\d|20\\d\\d)(?!s|\\d)`, "i"));
    if (m && Number(m[1]) <= NOW + 1) { found.year = Number(m[1]); break; }
  }
  return found;
}
function infobox(source) {
  const p = params(source), box = { specs: {} };
  const get = (...names) => { for (const n of names) { const v = plain(p[n]); if (v) return v; } return ""; };
  // Ölçüler: yalnızca ilk değer; rakam içermeyen metin alınmaz.
  const number = (...names) => { const v = get(...names).split(/[(;,]| \/ /)[0].replace(/\s+(empty|unloaded|loaded|with|without|unladen)\b.*$/i, "").trim(); return /\d/.test(v) && v.length <= 40 ? v : ""; };
  const year = get("service", "in service", "introduction", "introduced", "ship in service", "in service range", "in commission range", "ship commissioned", "first flight", "production date", "produced", "built range", "ship completed", "ship launched", "designed", "design date").match(/\b(19\d\d|20\d\d)\b/);
  if (year && Number(year[1]) <= NOW + 1) box.year = Number(year[1]);
  const maker = get("manufacturer", "national origin manufacturer", "builder", "ship builder", "builders", "developer").split(/,|\(/)[0].trim();
  if (maker && maker.length <= 60) box.maker = maker;
  box.range = number("vehicle range", "effective range", "range", "ship range", "range km");
  if (box.range && p["range km"] && /^[\d.,]+$/.test(box.range)) box.range += " km";
  const spec = (label, value, unit) => { if (value) box.specs[label] = unit && /^[\d.,]+$/.test(value) ? `${value} ${unit}` : value; };
  spec("Uzunluk", number("length", "ship length", "length m"), "m");
  spec("Ağırlık", number("weight", "mass", "max takeoff weight kg", "ship displacement", "displacement"), p["max takeoff weight kg"] && "kg");
  spec("Mürettebat", number("crew", "ship complement", "complement"));
  spec("Kalibre", number("caliber", "calibre"), "mm");
  spec("Azami hız", number("speed", "max speed", "ship speed", "max speed kmh"), p["max speed kmh"] && "km/h");
  // Ek özellikler: bilgi kutusundaki açık alanlar olduğu gibi (ölçüler ilk değerle, metinler kısaltılarak) alınır.
  const MORE = [
    ["Genişlik", "n", ["width", "ship beam", "beam", "width m"], "m"], ["Yükseklik", "n", ["height", "height m", "ship height"], "m"], ["Kanat açıklığı", "n", ["wingspan", "span", "wingspan m"], "m"],
    ["Çap", "n", ["diameter", "ship diameter"], "mm"], ["Namlu uzunluğu", "n", ["barrel length", "part length"], "mm"], ["Draft (su çekimi)", "n", ["ship draught", "ship draft"], "m"],
    ["Hizmet tavanı", "n", ["ceiling", "service ceiling", "service ceiling m"], "m"], ["Yük / faydalı yük", "n", ["useful load", "payload", "capacity", "ship capacity"]],
    ["Boş ağırlık", "n", ["empty weight", "empty weight kg", "gross weight", "weight empty"], ""], ["Azami kalkış ağırlığı", "n", ["max takeoff weight", "max takeoff weight lb"], ""],
    ["Atış hızı", "t", ["rate of fire", "fire rate", "cyclic rate"]], ["Namlu çıkış hızı", "t", ["muzzle velocity"]], ["Mühimmat", "t", ["cartridge", "ammunition", "caliber type", "shell"]],
    ["Çalışma sistemi", "t", ["action"]], ["Besleme", "t", ["feed system", "feed"]], ["Nişangah", "t", ["sights"]], ["Etkili menzil", "t", ["effective firing range", "effective range"]],
    ["Azami menzil", "t", ["maximum firing range", "max range", "maximum range"]], ["Motor", "t", ["engine", "engine type", "powerplant", "ship propulsion", "propulsion", "engine model"]],
    ["Güç", "t", ["power", "engine power", "power output", "ship power", "horsepower"]], ["Vites / şanzıman", "t", ["transmission"]], ["Yakıt kapasitesi", "t", ["fuel capacity", "fuel"]],
    ["Silahlanma", "t", ["armament", "primary armament", "secondary armament", "ship armament", "weapons", "armaments", "guns"]], ["Zırh", "t", ["armor", "armour", "ship armor", "ship armour", "protection"]],
    ["Savaş başlığı", "t", ["warhead", "warhead weight", "payload"]], ["Güdüm sistemi", "t", ["guidance system", "guidance", "steering system"]], ["Fırlatma platformu", "t", ["launch platform", "platform"]],
    ["Sensörler / radar", "t", ["sensors", "ship sensors", "radar", "avionics"]], ["Süspansiyon", "t", ["suspension"]], ["Arazi performansı", "t", ["ground clearance", "fording depth"]],
    ["Tasarım tarihi", "t", ["design date", "designed", "design year"]], ["Üretim yılları", "t", ["production date", "produced", "built range", "ship built", "production years"]],
    ["Üretim adedi", "t", ["number built", "built", "produced number", "number produced", "quantity", "total produced", "number"]], ["Birim maliyeti", "t", ["unit cost", "cost"]],
    ["Durum", "t", ["status"]], ["Menşei", "t", ["national origin", "origin", "place of origin"]], ["Tür / sınıf", "t", ["type", "ship class", "class"]], ["Hizmet dışı", "t", ["retired", "ship retired", "withdrawn", "ship decommissioned"]],
    ["Katıldığı savaşlar", "t", ["wars", "battles", "conflicts"]], ["Varyantlar", "t", ["variants", "variant"]], ["Ana yüklenici", "t", ["prime contractor"]]
  ];
  for (const [label, mode, keys, unit] of MORE) {
    if (box.specs[label]) continue;
    let v = mode === "n" ? number(...keys) : get(...keys);
    if (mode === "t") v = v.replace(/\s+/g, " ").trim();
    if (!v || v.length > 900 || /[{}|=<>]/.test(v) || /^(yes|no|\?|unknown|n\/a)$/i.test(v)) continue;
    if (mode === "t" && /^(none|-)$/i.test(v)) continue;
    box.specs[label] = unit && /^[\d.,]+$/.test(v) ? `${v} ${unit}` : v;
  }
  const designer = get("designer");
  if (designer && designer.length <= 80) box.specs["Tasarımcı"] = designer;
  const text = lead(source);
  if (!box.year && text.year) box.year = text.year;
  if (!box.maker && text.maker && !NOT_A_MAKER.test(text.maker)) box.maker = text.maker;
  box.v = BOX;
  return box;
}
module.exports = { infobox, lead, plain, BOX };
