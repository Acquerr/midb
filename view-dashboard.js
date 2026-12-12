const Views = {};
Views.dashboard = app => {
  const stats = [[DB.systems.length, "Sistem"], [U.countries().length, "Üretici ülke"], [DB.categories.length, "Kategori"]];
  app.innerHTML = `<h1>İstihbarat Paneli</h1>
    <form id="q" class="filters"><input name="q" type="search" placeholder="Sistem, ülke veya üretici ara"><button>Ara</button></form>
    <div class="grid">${stats.map(([n, t]) => `<div class="stat"><b>${n}</b><span>${t}</span></div>`).join("")}</div>
    <h2>Öne çıkanlar</h2>${U.cards(DB.systems.filter(s => s.featured))}
    <h2>Son eklenenler</h2>${U.cards(DB.systems.slice(-4).reverse())}
    <h2>Üretici ülkelere göre dağılım</h2><div class="box">${U.bars()}</div>`;
  app.querySelector("#q").onsubmit = e => {
    e.preventDefault();
    location.hash = "#/ara/" + encodeURIComponent(e.target.q.value);
  };
};
