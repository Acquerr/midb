// Denetim sayfaları: eksik alanlar ve her sistemin fotoğraf dosyası. Arama motorlarına kapalıdır.
const PART = 500;
const FIELDS = [["yıl", s => s.year], ["üretici", s => s.maker], ["kullanan ülke", s => (s.users || []).length], ["teknik özellik", s => Object.keys(s.specs || {}).length]];

module.exports = function report(systems, found, U, page, write, gone) {
  const live = systems.filter(s => found.has(s.id));
  const esc = U.esc, missing = s => FIELDS.filter(([, get]) => !get(s)).map(f => f[0]);
  const file = s => { const i = found.get(s.id); try { return decodeURIComponent(String(i.page || i.src).split("/").pop()).replace(/^File:/, ""); } catch (e) { return ""; } };
  const parts = Math.ceil(live.length / PART);
  const out = (name, title, body) => write(name, page(title, title, `<main>${body}</main>`, "", '<meta name="robots" content="noindex">'));
  out("denetim", "Denetim", `<h1>Denetim</h1><p>${live.length} sistem.</p>
<table>${FIELDS.map(([name, get]) => `<tr><th>Eksik ${name}</th><td>${live.filter(s => !get(s)).length}</td></tr>`).join("")}</table>
<p>${Array.from({ length: parts }, (_, i) => `<a href="/denetim-${i + 1}">Liste ${i + 1}</a>`).join(" ")}</p>
<h2>Bu yayında çıkanlar (${gone.length})</h2><p>${gone.map(esc).join(", ")}</p>`);
  for (let i = 0; i < parts; i++)
    out("denetim-" + (i + 1), "Denetim " + (i + 1), `<h1>Liste ${i + 1}</h1><ol start="${i * PART + 1}">${live.slice(i * PART, (i + 1) * PART)
      .map(s => `<li>${esc(s.name)} | ${esc(s.category)} | ${esc(s.year || "")} | foto: ${esc(file(s))}${missing(s).length ? " | eksik: " + missing(s).join(", ") : ""}</li>`).join("")}</ol>`);
};
