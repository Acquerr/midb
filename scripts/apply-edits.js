// data/edits.json (admin panelinden yazılır) kataloğa uygulanır. Hatalı kayıt yayını bozmaz, atlanır.
const FIELDS = ["name", "country", "year", "maker", "role", "range", "about", "wiki"];
const text = v => typeof v === "string" ? v.trim() : "";
const https = v => /^https:\/\/[^\s"'<>]+$/.test(text(v)) ? text(v) : "";

function patch(s, e) {
  for (const f of FIELDS) if (f in e) s[f] = f === "year" ? Number(e[f]) || null : text(e[f]);
  if (!s.name) s.name = s.id;
  if (!s.country) s.country = "Bilinmiyor";
  if (https(e.img)) {
    s.img = https(e.img);
    s.credit = { by: text(e.by), license: text(e.license), page: https(e.page) || https(e.img) };
  }
  if (https(e.source)) s.sources = [https(e.source)];
  if ("featured" in e) s.featured = !!e.featured;
  s.off = !!e.hidden;
}

module.exports = function applyEdits(catalog, edits) {
  const ids = new Set(catalog.flatMap(c => c.systems.map(s => s.id)));
  for (const e of edits.added || []) {
    const c = catalog.find(x => x.id === e.category);
    if (!c || !/^[a-z0-9-]+$/.test(e.id || "") || ids.has(e.id) || !text(e.name) || !https(e.source)) continue;
    ids.add(e.id);
    const s = { id: e.id, added: true, wiki: "" };
    patch(s, e);
    c.systems.push(s);
  }
  for (const s of catalog.flatMap(c => c.systems)) {
    const e = (edits.systems || {})[s.id];
    if (e) patch(s, e);
  }
};
