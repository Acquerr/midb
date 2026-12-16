// Sistemler sekmesi: arama, süzme, sıralama ve toplu işlemler.
const PAGE = 40;
let shown = PAGE, filter = "", selecting = false;
const picked = new Set();

const FILTERS = {
  live: s => statusOf(s)[0] === "Yayında",
  hidden: s => s.hidden,
  featured: s => s.featured,
  changed: s => s.changed,
  noyear: s => !s.year,
  nomaker: s => !s.maker,
  waiting: s => ["run", "bad"].includes(statusOf(s)[1])
};
function matches() {
  const q = $("find").value.trim().toLocaleLowerCase("tr"), category = $("category").value, order = $("sort").value;
  const year = s => Number(s.year) || (order === "new" ? -Infinity : Infinity);
  return allSystems()
    .filter(s => (!category || s.category === category) && (!filter || FILTERS[filter](s)) && `${s.name} ${s.country} ${s.maker || ""}`.toLocaleLowerCase("tr").includes(q))
    .sort((a, b) => order === "views" ? (views[b.id] || 0) - (views[a.id] || 0) || a.name.localeCompare(b.name, "tr") : order === "name" ? a.name.localeCompare(b.name, "tr") : order === "new" ? year(b) - year(a) : year(a) - year(b));
}
function list() {
  const hits = matches();
  $("count").textContent = hits.length + " sistem";
  $("results").innerHTML = hits.slice(0, shown).map(s => {
    const [text, tone] = statusOf(s);
    return `<button type="button" class="item" data-id="${esc(s.id)}"${selecting ? ` aria-pressed="${picked.has(s.id)}"` : ""}>${selecting ? '<span class="tick"></span>' : ""}${s.img ? `<img src="${esc(s.img)}" alt="" loading="lazy">` : "<i></i>"}<span><b>${esc(s.name)}</b><small>${esc([s.country, s.year].filter(Boolean).join(", "))}</small><small><em class="${tone}">${text}</em>${s.featured ? ", öne çıkan" : ""}${s.changed ? ", değiştirildi" : ""}${views[s.id] ? `, ${views[s.id]} görüntülenme` : ""}</small></span></button>`;
  }).join("");
  $("more").hidden = hits.length <= shown;
  $("bulk").hidden = !selecting;
  $("picked").textContent = picked.size ? picked.size + " sistem seçili" : "Listeden sistem seç";
}
const restart = () => { shown = PAGE; list(); };
function setFilter(name) {
  filter = name;
  document.querySelectorAll("#chips button").forEach(b => b.setAttribute("aria-pressed", b.dataset.f === name));
  restart();
}

$("find").oninput = $("category").onchange = $("sort").onchange = restart;
$("chips").onclick = e => { const b = e.target.closest("[data-f]"); if (b) setFilter(b.dataset.f); };
$("more").onclick = () => { shown += PAGE; list(); };
$("select").onclick = () => {
  selecting = !selecting;
  picked.clear();
  $("select").textContent = selecting ? "Bitti" : "Seç";
  list();
};
$("results").onclick = e => {
  const row = e.target.closest("[data-id]");
  if (!row) return;
  const id = row.dataset.id;
  if (!selecting) return openEditor(allSystems().find(s => s.id === id));
  picked.has(id) ? picked.delete(id) : picked.add(id);
  list();
};
const BULK = { hide: ["hidden", true, "gizlendi"], show: ["hidden", false, "gösterildi"], feature: ["featured", true, "öne çıkarıldı"], unfeature: ["featured", false, "öne çıkandan kaldırıldı"] };
$("bulk").onclick = async e => {
  const button = e.target.closest("[data-bulk]");
  if (!button) return;
  if (!picked.size) return toast("Önce listeden sistem seç.");
  const [field, value, word] = BULK[button.dataset.bulk], ids = [...picked];
  if (!confirm(`${ids.length} sistem için "${button.textContent}" uygulansın mı?`)) return;
  const ok = await save(d => ids.forEach(id => {
    const own = d.added.find(a => a.id === id);
    if (own) own[field] = value;
    else d.systems[id] = { ...d.systems[id], [field]: value };
  }), `Panel: ${ids.length} sistem ${word}`);
  if (ok) $("select").click();
};
$("mine").onclick = () => {
  $("find").value = $("category").value = "";
  setFilter("changed");
  tab("systems");
};
