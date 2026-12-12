Views.search = (app, query = "") => {
  const options = (label, list) => `<option value="">${label}</option>` + list.map(([v, t]) => `<option value="${U.esc(v)}">${U.esc(t)}</option>`).join("");
  const makers = [...new Set(DB.systems.map(s => s.maker))].sort();
  app.innerHTML = `<h1>Arama</h1><div class="filters">
      <input id="text" type="search" placeholder="İsim, ülke, üretici">
      <select id="country">${options("Tüm ülkeler", U.countries().map(c => [c, c]))}</select>
      <select id="maker">${options("Tüm üreticiler", makers.map(m => [m, m]))}</select>
      <select id="category">${options("Tüm kategoriler", DB.categories)}</select>
    </div><div id="results"></div>`;
  const $ = id => app.querySelector("#" + id);
  const norm = t => t.toLocaleLowerCase("tr").replace(/ı/g, "i");
  const run = () => {
    const q = norm($("text").value.trim());
    $("results").innerHTML = U.cards(DB.systems.filter(s =>
      norm(`${s.name} ${s.country} ${s.maker} ${U.cat(s.category)}`).includes(q) &&
      ["country", "maker", "category"].every(k => !$(k).value || s[k] === $(k).value)));
  };
  $("text").value = query;
  app.querySelectorAll("input,select").forEach(el => el.oninput = run);
  run();
};
