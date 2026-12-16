// Kataloğu işler ve ortak yardımcıları sağlar.
const DB = {
  categories: CATALOG,
  systems: CATALOG.flatMap(c => c.systems.map(s => ({ specs: {}, users: [], sources: [], ...s, category: c.id })))
};
const U = {
  esc: s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])),
  val: v => (v === null || v === undefined || v === "") ? "" : U.esc(v),
  sorted: (list, by) => {
    const order = { name: (a, b) => a.name.localeCompare(b.name, "tr"), new: (a, b) => (b.year || 0) - (a.year || 0), old: (a, b) => (a.year || 9999) - (b.year || 9999) }[by];
    return order ? [...list].sort(order) : list;
  },
  // Günlük seçki: Türkiye saatiyle gece 12'de tamamen değişir, gün içinde herkeste aynıdır.
  seed: 0,
  daily: n => {
    const day = Math.floor((Date.now() + 3 * 3600e3) / 864e5);
    const hash = text => [...text + ":" + day + (U.seed ? ":" + U.seed : "")].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
    return DB.systems.filter(s => s.category && s.img).map(s => [hash(s.id), s]).sort((a, b) => a[0] - b[0]).slice(0, n).map(x => x[1]);
  },
  chart: (rows, href) => {
    const max = Math.max(1, ...rows.map(r => r[1]));
    return `<div class="box">${rows.map(([label, n]) => `<a class="bar" href="${U.esc(href(label))}"><span>${U.esc(label)}</span><i style="width:${n / max * 100}%"></i><span>${n}</span></a>`).join("")}</div>`;
  },
  cat: id => (DB.categories.find(c => c.id === id) || { name: id }).name,
  groups: () => [...new Set(DB.categories.map(c => c.group))],
  find: id => DB.systems.find(s => s.id === id),
  inCategory: id => DB.systems.filter(s => s.category === id),
  countries: () => [...new Set(DB.systems.flatMap(s => s.country.split(" / ")))].sort((a, b) => a.localeCompare(b, "tr")),
  groupKey: name => ({ "Hafif Silahlar": "arms", "Kara Sistemleri": "land", "Hava Sistemleri": "air", "Deniz Sistemleri": "sea", "Savunma Sistemleri": "def" })[name],
  key: id => U.groupKey((DB.categories.find(c => c.id === id) || {}).group),
  // Commons'ta aranacak ifade: makale adı varsa o, yoksa sistem adı.
  query: s => (s.wiki || s.name).replace(/_/g, " ").replace(/\s*\(.*?\)/g, "").replace(/ sınıfı$/, " class"),
  photo: s => `<span class="ph" data-g="${U.key(s.category)}" style="--bg:url(&quot;${U.esc(s.img.replace("/960px-", "/500px-"))}&quot;)"><img src="${U.esc(s.img.replace("/960px-", "/500px-"))}" data-full="${U.esc(s.img)}" alt="" loading="lazy" decoding="async" onload="this.parentNode.classList.add('ok')" onerror="this.onerror=null;this.src=this.dataset.full"></span>`,
  card: s => `<a class="card" href="/sistem-${s.id}">${U.photo(s)}<span><b>${U.esc(s.name)}</b><small>${U.esc(s.country)}${s.year ? ", " + s.year : ""}</small></span></a>`,
  cards: list => list.length ? `<div class="list">${list.map(U.card).join("")}</div>` : `<p class="box">Sonuç yok. Aramayı kısaltmayı veya filtreleri temizlemeyi dene.</p>`,
  // Uzun listeleri parça parça gösterir.
  paged: (el, list, size = 40) => {
    let n = size;
    const draw = () => {
      el.innerHTML = U.cards(list.slice(0, n)) + (n < list.length ? `<div class="actions"><button type="button">Daha fazla göster (${list.length - n})</button></div>` : "");
      const more = el.querySelector(".actions button");
      if (more) more.onclick = () => { n += size; draw(); };
    };
    draw();
  },
  norm: t => String(t).toLocaleLowerCase("tr").replace(/ı/g, "i"),
  match: (s, q) => U.norm(`${s.name} ${s.country} ${s.maker || ""} ${U.cat(s.category)} ${s.role || ""}`).includes(U.norm(q.trim())),
  bars: () => {
    const rows = U.countries().map(c => [c, DB.systems.filter(s => s.country.split(" / ").includes(c)).length]).sort((a, b) => b[1] - a[1]);
    return rows.map(([c, n]) => `<a class="bar" href="#/ulkeler/${encodeURIComponent(c)}"><span>${U.esc(c)}</span><i style="width:${n / rows[0][1] * 100}%"></i><span>${n}</span></a>`).join("");
  }
};
