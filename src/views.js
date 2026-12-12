// Ana sayfa ekranları
const Views = {};

Views.home = app => {
  const stats = [[DB.systems.length, "Sistem"], [U.countries().length, "Üretici ülke"], [DB.categories.length, "Kategori"]];
  app.innerHTML = `<h1>İstihbarat Paneli</h1>
    <form id="q" class="filters"><input name="q" type="search" placeholder="Sistem, ülke veya üretici ara"><button>Ara</button></form>
    <p style="margin-bottom:10px"><button type="button" id="random">Rastgele sistem</button></p>
    <div class="grid">${stats.map(([n, t]) => `<div class="stat"><b>${n}</b><span>${t}</span></div>`).join("")}</div>
    ${(recent => recent.length ? `<h2>Son baktıkların</h2>${U.cards(recent)}` : "")(getRecent().map(U.find).filter(Boolean))}
    <h2>Öne çıkanlar</h2>${U.cards(DB.systems.filter(s => s.featured))}
    <h2>Üretici ülkelere göre dağılım</h2><div class="box">${U.bars()}</div>`;
  app.querySelector("#random").onclick = () => {
    location.href = "/sistem-" + DB.systems[Math.floor(Math.random() * DB.systems.length)].id;
  };
  app.querySelector("#q").onsubmit = e => {
    e.preventDefault();
    location.hash = "#/ara/" + encodeURIComponent(e.target.q.value);
  };
};

// Tüm sistemler tek sayfada: ana grup > kategori > sistem
Views.categories = (app, id) => {
  const section = c => `<h3 lang="en">${c.name} (${c.systems.length})</h3>${U.cards(U.inCategory(c.id))}`;
  if (id) {
    const c = DB.categories.find(x => x.id === id);
    app.innerHTML = `<a href="#/kategoriler">← Tüm kategoriler</a>${c ? section(c) : "<p>Bulunamadı</p>"}`;
    return;
  }
  app.innerHTML = `<h1>Kategoriler</h1><div class="chips">${DB.categories.map(c => `<a href="#/kategoriler/${c.id}" lang="en">${c.name}</a>`).join("")}</div>` +
    U.groups().map(g => `<h2>${g}</h2>${DB.categories.filter(c => c.group === g).map(section).join("")}`).join("");
};

Views.search = (app, query = "") => {
  const options = (label, list) => `<option value="">${label}</option>` + list.map(([v, t]) => `<option value="${U.esc(v)}">${U.esc(t)}</option>`).join("");
  const makers = [...new Set(DB.systems.map(s => s.maker).filter(Boolean))].sort();
  app.innerHTML = `<h1>Arama</h1><div class="filters">
      <input id="text" type="search" placeholder="İsim, ülke, üretici">
      <select id="category">${options("Tüm kategoriler", DB.categories.map(c => [c.id, c.name]))}</select>
      <select id="country">${options("Tüm ülkeler", U.countries().map(c => [c, c]))}</select>
      <select id="user">${options("Kullanan ülke", [...new Set(DB.systems.flatMap(s => s.users))].sort((a, b) => a.localeCompare(b, "tr")).map(c => [c, c]))}</select>
      <select id="maker">${options("Tüm üreticiler", makers.map(m => [m, m]))}</select>
      <select id="sort">${options("Sıralama: kategori", [["name", "İsme göre"], ["new", "En yeni"], ["old", "En eski"]])}</select>
    </div><p id="count"></p><div id="results"></div>`;
  const $ = id => app.querySelector("#" + id);
  const norm = t => t.toLocaleLowerCase("tr").replace(/ı/g, "i");
  const run = () => {
    const q = norm($("text").value.trim());
    const list = DB.systems.filter(s =>
      norm(`${s.name} ${s.country} ${s.maker || ""} ${U.cat(s.category)}`).includes(q) &&
      ["country", "maker", "category"].every(k => !$(k).value || s[k] === $(k).value) &&
      (!$("user").value || s.users.includes($("user").value)));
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

Views.compare = (app, first) => {
  const select = (id, chosen) => `<select id="${id}" aria-label="Sistem ${id}">${DB.categories.map(c =>
    `<optgroup label="${c.name}">${U.inCategory(c.id).map(s => `<option value="${s.id}"${s.id === chosen ? " selected" : ""}>${U.esc(s.name)}</option>`).join("")}</optgroup>`).join("")}</select>`;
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

Views.countries = (app, name) => {
  if (!name) { app.innerHTML = `<h1>Ülkeler</h1><div class="box">${U.bars()}</div>`; return; }
  app.innerHTML = `<a href="#/ulkeler">← Ülkeler</a><h1>${U.esc(name)}</h1>
    <h2>Ürettiği sistemler</h2>${U.cards(DB.systems.filter(s => s.country === name))}
    <h2>Kullandığı sistemler (kayıtlı olanlar)</h2>${U.cards(DB.systems.filter(s => s.users.includes(name)))}`;
};

Views.favorites = app => {
  const list = getFavorites().map(U.find).filter(Boolean);
  app.innerHTML = `<h1>Favoriler</h1>${list.length ? U.cards(list) : `<p class="box">Henüz favori yok. Bir sistemin sayfasında ☆ düğmesine dokun.</p>`}`;
};

Views.timeline = app => {
  const dated = DB.systems.filter(s => s.year).sort((a, b) => a.year - b.year);
  const decade = s => Math.floor(s.year / 10) * 10;
  app.innerHTML = `<h1>Zaman Çizelgesi</h1>` + [...new Set(dated.map(decade))].map(d =>
    `<h2>${d} – ${d + 9}</h2>${U.cards(dated.filter(s => decade(s) === d))}`).join("");
};

Views.about = app => {
  app.innerHTML = `<h1>Hakkında ve gizlilik</h1>
    <div class="box"><p>Bu site kamuya açık kaynaklardan derlenmiş eğitim amaçlı bilgiler sunar. Silah veya parça satmaz, satışa yönlendirmez.</p>
    <h2>Gizlilik</h2><p>Site hesap, form veya reklam çerezi kullanmaz. Favoriler, son bakılanlar ve tema seçimi yalnızca cihazında saklanır. Görseller Wikipedia sunucularından yüklenir; bu sırada IP adresin Wikimedia'ya iletilir. Reklam eklenirse bu metin güncellenecektir.</p>
    <h2>İletişim</h2><p><a href="mailto:aberattascii@gmail.com">aberattascii@gmail.com</a></p></div>`;
};
