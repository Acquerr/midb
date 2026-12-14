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
    .replace(/\s{2,}/g, " ").replace(/(,\s*)+/g, ", ").replace(/^[,\s]+|[,\s]+$/g, "");
}
function infobox(source) {
  const p = params(source), box = { specs: {} };
  const get = (...names) => { for (const n of names) { const v = plain(p[n]); if (v) return v; } return ""; };
  // Ölçüler: yalnızca ilk değer; rakam içermeyen metin alınmaz.
  const number = (...names) => { const v = get(...names).split(/[(;,]| \/ /)[0].replace(/\s+(empty|unloaded|loaded|with|without|unladen)\b.*$/i, "").trim(); return /\d/.test(v) && v.length <= 40 ? v : ""; };
  const year = get("service", "in service", "introduction", "introduced", "first flight", "production date", "produced", "designed", "design date", "ship commissioned").match(/\b(19\d\d|20\d\d)\b/);
  if (year && Number(year[1]) <= NOW + 1) box.year = Number(year[1]);
  const maker = get("manufacturer", "national origin manufacturer", "builder", "ship builder", "builders").split(/,|\(/)[0].trim();
  if (maker && maker.length <= 60) box.maker = maker;
  box.range = number("vehicle range", "effective range", "range", "ship range", "range km");
  if (box.range && p["range km"] && /^[\d.,]+$/.test(box.range)) box.range += " km";
  const spec = (label, value, unit) => { if (value) box.specs[label] = unit && /^[\d.,]+$/.test(value) ? `${value} ${unit}` : value; };
  spec("Uzunluk", number("length", "ship length", "length m"), "m");
  spec("Ağırlık", number("weight", "mass", "max takeoff weight kg", "ship displacement", "displacement"), p["max takeoff weight kg"] && "kg");
  spec("Mürettebat", number("crew", "ship complement", "complement"));
  spec("Kalibre", number("caliber", "calibre"), "mm");
  spec("Azami hız", number("speed", "max speed", "ship speed", "max speed kmh"), p["max speed kmh"] && "km/h");
  const designer = get("designer");
  if (designer && designer.length <= 80) box.specs["Tasarımcı"] = designer;
  return box;
}
module.exports = { infobox, plain };
