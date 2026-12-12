Views.detail = (app, id) => {
  const s = U.find(id);
  if (!s) { app.innerHTML = `<h1>Bulunamadı</h1><a href="#/">Panele dön</a>`; return; }
  const rows = [
    ["Üretici", U.val(s.maker)], ["Ülke", U.val(s.country)], ["Hizmete giriş", U.val(s.year)],
    ["Kullanım amacı", U.val(s.role)], ["Kamuya açık menzil", U.val(s.range)],
    ...Object.entries(s.specs).map(([k, v]) => [U.esc(k), U.val(v)]),
    ["Kullanıcı ülkeler", U.val(s.users.join(", ")) + (s.usersNote ? ` (${U.esc(s.usersNote)})` : s.users.length ? " (liste eksik olabilir)" : "")]
  ];
  app.innerHTML = `<a href="#/kategoriler/${s.category}">← ${U.cat(s.category)}</a><h1>${U.esc(s.name)}</h1><p style="margin-bottom:14px"><button type="button" data-fav="${s.id}">☆ Favorilere ekle</button> <button type="button" data-share>Paylaş</button></p><figure></figure>
    <table>${rows.map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join("")}</table>
    <h2>Kaynakça</h2>${[s.source, ...(s.extra || [])].map(u => `<p><a href="${u}" target="_blank" rel="noopener">${U.esc(u)}</a></p>`).join("")}<small>Erişim: Aralık 2026</small>
    <p style="margin-top:16px"><a href="#/karsilastir/${s.id}">Bu sistemi karşılaştır →</a></p>
    <h2>Benzer sistemler</h2>${U.cards(DB.systems.filter(x => x.category === s.category && x.id !== s.id))}`;
  if (typeof markFavorites === "function" && app.querySelectorAll) markFavorites();
  loadImage(s, app.querySelector("figure"));
};
