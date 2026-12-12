Views.search = (app, query = "") => {
  const options = (label, list) => `<option value="">${label}</option>` + list.map(([v, t]) => `<option value="${U.esc(v)}">${U.esc(t)}</option>`).join("");
  const makers = [...new Set(DB.systems.map(s => s.maker))].sort();
  app.innerHTML = `<h1>Arama</h1><div class="filters">
      <input id="text" type="search" placeholder="İsim, ülke, üretici">
      <select id="country">${options("Tüm ülkeler", U.countries().map(c => [c, c]))}</select>
      <select id="maker">${options("Tüm üreticiler", makers.map(m => [m, m]))}</select>
      <select id="category">${options("Tüm kategoriler", DB.categories)}</select>
      <select id="sort"><option value="">Sıralama: varsayılan</option><option value="name">İsme göre</option><option value="new">En yeni</option><option value="old">En eski</option></select>
    </div><p id="count"></p><div id="results"></div>`;
  const $ = id => app.querySelector("#" + id);
  const norm = t => t.toLocaleLowerCase("tr").replace(/ı/g, "i");
  const run = () => {
    const q = norm($("text").value.trim());
    const list = DB.systems.filter(s =>
      norm(`${s.name} ${s.country} ${s.maker} ${U.cat(s.category)}`).includes(q) &&
      ["country", "maker", "category"].every(k => !$(k).value || s[k] === $(k).value));
    const by = $("sort").value;
    if (by === "name") list.sort((a, b) => a.name.localeCompare(b.name, "tr"));
    if (by === "new") list.sort((a, b) => (b.year || 0) - (a.year || 0));
    if (by === "old") list.sort((a, b) => (a.year || 9999) - (b.year || 9999));
    $("count").textContent = list.length + " sonuç";
    $("results").innerHTML = U.cards(list);
  };
  $("text").value = query;
  app.querySelectorAll("input,select").forEach(el => el.oninput = run);
  run();
};
