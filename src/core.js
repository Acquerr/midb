// Kataloğu işler ve ortak yardımcıları sağlar.
const DB = {
  categories: CATALOG,
  systems: CATALOG.flatMap(c => c.systems.map(s => ({ specs: {}, users: [], sources: [], ...s, category: c.id })))
};
const U = {
  esc: s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])),
  val: v => (v === null || v === undefined || v === "") ? "Bilgi yok" : U.esc(v),
  cat: id => (DB.categories.find(c => c.id === id) || { name: id }).name,
  groups: () => [...new Set(DB.categories.map(c => c.group))],
  find: id => DB.systems.find(s => s.id === id),
  inCategory: id => DB.systems.filter(s => s.category === id),
  countries: () => [...new Set(DB.systems.map(s => s.country))].sort((a, b) => a.localeCompare(b, "tr")),
  card: s => `<a class="card" href="/sistem-${s.id}"><span class="tag" lang="en">${U.cat(s.category)}</span><br><b>${U.esc(s.name)}</b><small>${U.esc(s.country)}${s.year ? " · " + s.year : ""}</small></a>`,
  cards: list => list.length ? `<div class="grid">${list.map(U.card).join("")}</div>` : `<p class="box">Sonuç yok.</p>`,
  bars: () => {
    const rows = U.countries().map(c => [c, DB.systems.filter(s => s.country === c).length]).sort((a, b) => b[1] - a[1]);
    return rows.map(([c, n]) => `<a class="bar" href="#/ulkeler/${encodeURIComponent(c)}"><span>${U.esc(c)}</span><i style="width:${n / rows[0][1] * 100}%"></i><span>${n}</span></a>`).join("");
  }
};
