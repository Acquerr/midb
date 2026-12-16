// Ziyaretçilerin "Hata bildir" ile gönderdikleri; yalnızca panele giriş yapan görür.
const REASONS = { image: "Görsel yanlış", info: "Bilgi yanlış", missing: "Bilgi eksik" };

async function reportList(done) {
  const box = $("reports");
  try {
    const res = await fetch("/api/reports", { method: done ? "DELETE" : "GET", headers: { authorization: "Bearer " + token }, body: done && JSON.stringify(done), cache: "no-store" });
    if (!res.ok) throw new Error(res.status);
    const rows = await res.json();
    const badge = $("reportBadge"); badge.hidden = !rows.length; badge.textContent = rows.length;
    const known = allSystems();
    box.innerHTML = rows.map(r => {
      const s = known.find(x => x.id === r.id);
      return `<div class="report" data-id="${esc(r.id)}" data-reason="${esc(r.reason)}"><span><b>${esc(s ? s.name : r.id)}</b><small>${esc(REASONS[r.reason] || r.reason)}, ${Number(r.count)} kez, son: ${esc(r.last)}</small></span>${s ? '<button type="button" class="small" data-do="edit">Düzenle</button>' : ""}<button type="button" class="small" data-do="done">Tamam</button></div>`;
    }).join("") || '<p class="muted">Bekleyen bildirim yok.</p>';
  } catch (e) {
    box.innerHTML = `<p class="muted">Bildirimler alınamadı (${esc(e.message)}).</p>`;
  }
}
$("reports").onclick = e => {
  const button = e.target.closest("[data-do]");
  if (!button) return;
  const { id, reason } = button.closest("[data-id]").dataset;
  if (button.dataset.do === "edit") openEditor(allSystems().find(s => s.id === id));
  else reportList({ id, reason });
};
