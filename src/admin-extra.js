// Özet: ülkelere göre dağılım ve veri denetimi. Düzenleyici: Wikipedia bağlantısı ve taslak koruma.
function countryChart() {
  const live = allSystems().filter(s => statusOf(s)[0] === "Yayında");
  const first = s => String(s.country || "Bilinmiyor").split("/")[0].trim();
  chart($("countryChart"), tally(live.map(first)).slice(0, 12));
}
function audit() {
  const all = allSystems().filter(s => !s.hidden), problems = [];
  const names = {};
  all.forEach(s => (names[s.name.toLowerCase()] = names[s.name.toLowerCase()] || []).push(s));
  Object.values(names).filter(l => l.length > 1).forEach(l => l.forEach(s => problems.push([s, "Aynı ada sahip başka kayıt var"])));
  all.forEach(s => {
    const y = Number(s.year);
    if (s.year && (!Number.isFinite(y) || y < 1900 || y > 2026)) problems.push([s, `Yıl şüpheli: ${s.year}`]);
    if (s.img && !/^https:/.test(s.img)) problems.push([s, "Görsel adresi https değil"]);
    if (s.source && !/^https:/.test(s.source)) problems.push([s, "Kaynak adresi https değil"]);
    if (!s.about) problems.push([s, "Açıklama boş"]);
  });
  const box = $("audit");
  box.innerHTML = problems.length ? problems.slice(0, 60).map(([s, why]) => `<button type="button" class="item" data-id="${esc(s.id)}"><span><b>${esc(s.name)}</b><small>${esc(why)}</small></span></button>`).join("") + (problems.length > 60 ? `<p class="muted pad">… ve ${problems.length - 60} kayıt daha</p>` : "") : '<p class="muted pad">Sorun bulunmadı.</p>';
}
$("audit").onclick = e => {
  const b = e.target.closest("[data-id]"); if (!b) return;
  const s = allSystems().find(x => x.id === b.dataset.id); if (s) openEditor(s);
};
const refreshExtra = refresh;
refresh = function () { refreshExtra(); countryChart(); audit(); };

// Taslak koruma: düzenleyicide yazılanlar bu cihazda saklanır, kapanırsa geri sorulur.
(() => {
  const form = $("edit");
  let id = "";
  new MutationObserver(() => {
    if (!form.querySelector(".fields") || form.dataset.d) return;
    form.dataset.d = "1";
    const title = (form.querySelector(".sheethead b") || {}).textContent || "yeni";
    id = "draft:" + title;
    const wiki = (form.querySelector("[name=wiki]") || {}).value;
    if (wiki) form.querySelector(".fields").insertAdjacentHTML("afterbegin", `<a class="btn small" href="https://en.wikipedia.org/wiki/${encodeURIComponent(wiki.replace(/ /g, "_"))}" target="_blank" rel="noopener">Wikipedia makalesini aç</a>`);
    let d; try { d = JSON.parse(localStorage.getItem(id) || "null"); } catch (e) {}
    if (d && confirm("Bu sistem için kaydedilmemiş bir taslak var. Geri yüklensin mi?")) {
      Object.entries(d).forEach(([k, v]) => { const el = form.querySelector(`[name="${k}"]`); if (el && el.type !== "checkbox") el.value = v; });
    }
  }).observe(form, { childList: true });
  form.addEventListener("input", () => {
    if (!id) return;
    const d = {}; form.querySelectorAll("input[name],textarea[name]").forEach(el => { if (el.type !== "checkbox" && el.value) d[el.name] = el.value; });
    try { localStorage.setItem(id, JSON.stringify(d)); } catch (e) {}
  });
  form.addEventListener("submit", () => { try { localStorage.removeItem(id); } catch (e) {} });
  $("sheet").addEventListener("close", () => { form.dataset.d = ""; id = ""; });
})();
