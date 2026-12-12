Views.compare = (app, first) => {
  const select = (id, chosen) => `<select id="${id}" aria-label="Sistem ${id}">${DB.systems.map(s =>
    `<option value="${s.id}"${s.id === chosen ? " selected" : ""}>${U.esc(s.name)}</option>`).join("")}</select>`;
  const a = U.find(first) ? first : DB.systems[0].id;
  const b = DB.systems.find(s => s.id !== a && s.category === U.find(a).category) || DB.systems.find(s => s.id !== a);
  app.innerHTML = `<h1>Karşılaştır</h1><div class="filters">${select("a", a)}${select("b", b.id)}</div><div class="scroll" id="out"></div>`;
  const run = () => {
    const [x, y] = ["a", "b"].map(k => U.find(app.querySelector("#" + k).value));
    const get = (s, k) => ({ "Kategori": U.cat(s.category), "Ülke": s.country, "Üretici": s.maker, "Hizmete giriş": s.year, "Amaç": s.role, "Menzil": s.range }[k] ?? s.specs[k]);
    const keys = [...new Set(["Kategori", "Ülke", "Üretici", "Hizmete giriş", "Amaç", "Menzil", ...Object.keys(x.specs), ...Object.keys(y.specs)])];
    app.querySelector("#out").innerHTML = `<table><tr><th></th><td><b>${U.esc(x.name)}</b></td><td><b>${U.esc(y.name)}</b></td></tr>${
      keys.map(k => `<tr><th>${U.esc(k)}</th><td>${U.val(get(x, k))}</td><td>${U.val(get(y, k))}</td></tr>`).join("")}</table>`;
  };
  app.querySelectorAll("select").forEach(el => el.onchange = run);
  run();
};
