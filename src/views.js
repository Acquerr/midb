// Ana sayfa ekranları
const Views = {};

Views.home = app => {
  const domains = U.groups().map(g => `<h3>${g}</h3><div class="tiles">${DB.categories.filter(c => c.group === g).map(c =>
    `<a class="tile" href="#/kategoriler/${c.id}">${U.photo(U.inCategory(c.id)[0])}<b lang="en">${c.name}</b><small>${c.systems.length} sistem</small></a>`).join("")}</div>`).join("");
  const poster = s => `<a class="slide" href="/sistem-${s.id}">${U.photo(s)}<b>${U.esc(s.name)}</b><small>${U.esc(s.role || s.country)}</small></a>`;
  // Kapak: günün sistemi ve günün seçkisi; her gece 12'de yenilenir.
  const covers = U.daily(7);
  const cover = (s, i) => `<a href="/sistem-${s.id}"><span class="ph" data-g="${U.key(s.category)}" style="--bg:url(&quot;${U.esc(s.img)}&quot;)"><img src="${U.esc(s.img)}" alt="" onload="this.parentNode.classList.add('ok')"></span>
    <span class="cap"><small>${i ? "Günün seçkisi" : "Günün sistemi"}, ${U.esc(s.country)}${s.year ? " " + s.year : ""}</small><b>${U.esc(s.name)}</b><em>İncele</em></span></a>`;
  const newest = U.sorted(DB.systems.filter(s => s.year), "new").slice(0, 10);
  const turkish = U.sorted(DB.systems.filter(s => Countries.of(s).includes("Türkiye")), "new").slice(0, 14);
  const recent = getRecent().map(U.find).filter(Boolean);
  // Keşif ilerlemesi: bakılmamış sistemlerden her gün aynı kalan rastgele bir seçki
  let seenIds = []; try { seenIds = JSON.parse(localStorage.getItem("seen") || "[]"); } catch (e) {}
  const seenSet = new Set(seenIds), dayKey = new Date().toISOString().slice(0, 10);
  const hash = t => { let h = 0; for (const c of t) h = (h * 31 + c.charCodeAt(0)) | 0; return h; };
  const unseen = DB.systems.filter(s => !seenSet.has(s.id)).sort((a, b) => hash(dayKey + a.id) - hash(dayKey + b.id)).slice(0, 10);
  const explored = Math.round(seenIds.filter(id => U.find(id)).length / DB.systems.length * 1000) / 10;
  // Yıl dönümleri: bu yıl 25, 50, 75, 100 ya da 125. yılını dolduran sistemler (yıl bilgisi olanlar).
  const thisYear = new Date().getFullYear();
  const anniversary = DB.systems.filter(s => s.year && [25, 50, 75, 100, 125].includes(thisYear - s.year)).sort((a, b) => (a.year - b.year) || a.name.localeCompare(b.name, "tr")).slice(0, 12);
  app.innerHTML = `<div id="acctbar" class="acctbar"></div>
    <input id="q" type="search" placeholder="${DB.systems.length} sistemde ara" aria-label="Sistem ara" autocomplete="off">
    <div id="top"><div class="covers">${covers.map(cover).join("")}</div><p class="swipe">Diğerleri için yana kaydır</p></div>
    <div id="live"></div>
    <div id="rest">
      <h2>Kategoriler</h2>${domains}
      <div class="chips"><a href="#/akis">Akış</a><a href="#/ulkeler">Ülkeler</a><a href="#/ureticiler">Üreticiler</a><a href="#/zaman">Zaman çizelgesi</a><a href="#" id="rnd">Rastgele sistem</a><a href="#/istatistik">İstatistikler</a></div>
      ${didYouKnow()}
      <div id="popular" class="ranked"></div>
      <h2>Türk yapımı</h2><div class="rail">${turkish.map(poster).join("")}</div>
      ${anniversary.length ? `<h2>Bu yıl yıl dönümü</h2><p class="muted">Hizmete girişinin 25, 50, 75, 100 ya da 125. yılı.</p><div class="rail">${anniversary.map(s => poster(s).replace("</small>", ` · ${thisYear - s.year}. yıl</small>`)).join("")}</div>` : ""}
      <h2>En yeni sistemler</h2><div class="rail">${newest.map(poster).join("")}</div>
      ${recent.length ? `<h2>Son baktıkların</h2><div class="rail">${recent.map(poster).join("")}</div>` : ""}
      ${unseen.length ? `<h2>Henüz bakmadıkların</h2><p class="muted">Şimdiye kadar sistemlerin %${String(explored).replace(".", ",")} kadarını keşfettin. Seçki her gün yenilenir.</p><div class="rail">${unseen.map(poster).join("")}</div>` : ""}
      <button type="button" class="primary" id="random">Rastgele bir sistem aç</button>
    </div>`;
  const fillAcct = () => {
    const box = app.querySelector("#acctbar");
    if (!box) return;
    box.innerHTML = Account.user
      ? `<a class="me" href="/#/hesap"><span>Hesabım</span><b>${Account.user}</b></a>`
      : `<a class="primary" href="/#/hesap/uye">Üye ol</a><a class="alt" href="/#/hesap/giris">Giriş yap</a>`;
  };
  fillAcct(); Account.ready.then(fillAcct);
  // Yönetim panelinden günün seçkisi değiştirildiyse kapaklar yeni seçkiyle yenilenir.
  fetch("/api/daily").then(r => r.ok ? r.json() : null).then(d => {
    const box = app.querySelector(".covers");
    if (!d || !d.seed || d.seed === U.seed || !box) return;
    U.seed = d.seed;
    box.innerHTML = U.daily(7).map(cover).join("");
    box.scrollTo(0, 0);
  }).catch(() => {});
  // Son 30 günde en çok açılan sistemler.
  fetch("/api/stats").then(r => r.ok ? r.json() : null).then(data => {
    const top = data ? data.pages.map(p => U.find(p.path.replace("/sistem-", ""))).filter(Boolean).slice(0, 4) : [];
    const box = app.querySelector("#popular");
    if (box && top.length >= 3) box.innerHTML = "<h2>Çok bakılanlar</h2>" + U.cards(top);
  }).catch(() => {});
  app.querySelector("#random").onclick = () => {
    location.href = "/sistem-" + DB.systems[Math.floor(Math.random() * DB.systems.length)].id;
  };
  // Yazdıkça sonuçları göster.
  app.querySelector("#rnd").onclick = e => { e.preventDefault(); const l = DB.systems.filter(x => x.img); location.href = "/sistem-" + l[Math.floor(Math.random() * l.length)].id; };
  app.querySelector("#q").oninput = e => {
    const q = e.target.value.trim();
    app.querySelector("#rest").hidden = app.querySelector("#top").hidden = !!q;
    const live = app.querySelector("#live");
    live.innerHTML = q ? "<h2>Sonuçlar</h2><div></div>" : "";
    if (q) U.paged(live.lastChild, DB.systems.filter(s => U.match(s, q)), 20);
  };
};

// Tüm sistemler tek sayfada: ana grup > kategori > sistem
Views.categories = (app, id) => {
  const section = c => `<h3 lang="en">${c.name} (${c.systems.length})</h3>${U.cards(U.inCategory(c.id).slice(0, 4))}<div class="actions"><a class="btn" href="#/kategoriler/${c.id}">Tümünü gör</a></div>`;
  const current = DB.categories.find(c => c.id === id);
  const chip = (href, label, on) => `<a href="${href}" lang="en" aria-pressed="${on}">${label}</a>`;
  app.innerHTML = `<h1>Kategoriler</h1><div class="chips">${chip("#/kategoriler", "Tümü", !current)}${
    DB.categories.map(c => chip("#/kategoriler/" + c.id, c.name, c === current)).join("")}</div>` +
    (current ? `<h3 lang="en">${current.name} (${current.systems.length})</h3><select id="order" aria-label="Sıralama"><option value="">Varsayılan sıra</option><option value="name">İsme göre</option><option value="new">En yeni</option><option value="old">En eski</option></select><div id="all"></div>` : U.groups().map(g => `<h2>${g}</h2>${DB.categories.filter(c => c.group === g).map(section).join("")}`).join(""));
  const on = app.querySelector('.chips [aria-pressed="true"]');
  on.parentNode.scrollLeft = on.offsetLeft - 16;
  if (current) {
    const order = app.querySelector("#order"), inCat = U.inCategory(current.id);
    const where = document.createElement("select");
    where.id = "cc"; where.setAttribute("aria-label", "Ülke");
    where.innerHTML = '<option value="">Tüm ülkeler</option>' + [...new Set(inCat.flatMap(x => Countries.of(x)))].sort((a, b) => a.localeCompare(b, "tr")).map(c => `<option>${U.esc(c)}</option>`).join("");
    order.after(where);
    const draw = () => U.paged(app.querySelector("#all"), U.sorted(inCat.filter(x => !where.value || Countries.of(x).includes(where.value)), order.value));
    order.onchange = where.onchange = draw;
    draw();
  }
};

// Biliyor muydun?: katalogdaki verilerden günlük seçilen bir bilgi.
function didYouKnow() {
  const day = Math.floor(Date.now() / 864e5), facts = [];
  const byUsers = [...DB.systems].sort((a, b) => (b.users || []).length - (a.users || []).length)[0];
  if (byUsers && byUsers.users.length > 3) facts.push([`${byUsers.name}, katalogda en çok ülkenin kullandığı sistem: ${byUsers.users.length} ülke.`, byUsers.id]);
  DB.categories.forEach(c => {
    const dated = c.systems.filter(x => x.year).sort((a, b) => a.year - b.year);
    if (dated.length > 5) facts.push([`${c.name} kategorisindeki en eski sistem ${dated[0].name} (${dated[0].year}); en yenisi ${dated[dated.length - 1].name} (${dated[dated.length - 1].year}).`, dated[0].id]);
  });
  const tally = Countries.tally();
  Object.entries(tally).filter(([, t]) => t.made > 20).forEach(([c, t]) => facts.push([`${c} katalogda ${t.made} sistemle yer alıyor, ${t.used} sistemi de kullanıyor.`, null, c]));
  const dec = {}; DB.systems.filter(s => s.year).forEach(s => { const d = Math.floor(s.year / 10) * 10; dec[d] = (dec[d] || 0) + 1; });
  const busiest = Object.entries(dec).sort((a, b) => b[1] - a[1])[0];
  if (busiest) facts.push([`En çok sistem ${busiest[0]}'lerde hizmete girmiş: ${busiest[1]} sistem.`, null, null, "#/zaman"]);
  if (!facts.length) return "";
  const [text, id, country, link] = facts[(day * 7) % facts.length];
  const href = id ? `/sistem-${id}` : country ? `#/ulkeler/${encodeURIComponent(country)}` : link;
  return `<a class="know" href="${href}"><small>Biliyor muydun?</small><b>${U.esc(text)}</b></a>`;
}

Views.search = (app, query = "") => {
  const options = (label, list) => `<option value="">${label}</option>` + list.map(([v, t]) => `<option value="${U.esc(v)}">${U.esc(t)}</option>`).join("");
  const makers = [...new Set(DB.systems.map(s => s.maker).filter(Boolean))].sort();
  app.innerHTML = `<h1>Ara</h1>
    <input id="text" type="search" placeholder="İsim, ülke, üretici veya görev" aria-label="Ara">
    <details><summary>Filtreler ve sıralama</summary><div class="filters">
      <select id="category">${options("Tüm kategoriler", DB.categories.map(c => [c.id, c.name]))}</select>
      <select id="country">${options("Tüm ülkeler", U.countries().map(c => [c, c]))}</select>
      <select id="user">${options("Kullanan ülke", [...new Set(DB.systems.flatMap(s => s.users))].sort((a, b) => a.localeCompare(b, "tr")).map(c => [c, c]))}</select>
      <select id="maker">${options("Tüm üreticiler", makers.map(m => [m, m]))}</select>
      <input id="yfrom" type="number" inputmode="numeric" min="1900" max="2030" placeholder="Yıl: en az" aria-label="En az yıl"><input id="yto" type="number" inputmode="numeric" min="1900" max="2030" placeholder="Yıl: en çok" aria-label="En çok yıl">
      <select id="sort">${options("Sıralama: kategori", [["name", "İsme göre"], ["new", "En yeni"], ["old", "En eski"]])}</select>
      <button type="button" id="clear">Temizle</button>
    </div></details><p id="count" aria-live="polite"></p><div id="results"></div>`;
  const $ = id => app.querySelector("#" + id);
  const run = () => {
    const list = DB.systems.filter(s => U.match(s, $("text").value) &&
      ["maker", "category"].every(k => !$(k).value || s[k] === $(k).value) &&
      (!$("yfrom").value || s.year >= +$("yfrom").value) && (!$("yto").value || s.year <= +$("yto").value) &&
      (!$("country").value || Countries.of(s).includes($("country").value)) &&
      (!$("user").value || s.users.includes($("user").value)));
    $("count").textContent = list.length + " sonuç";
    U.paged($("results"), U.sorted(list, $("sort").value));
  };
  $("text").value = query;
  app.querySelectorAll("input,select").forEach(el => el.oninput = run);
  $("clear").onclick = () => { app.querySelectorAll("input,select").forEach(el => el.value = ""); run(); };
  run();
};

// İki ya da üç sistem yan yana; üçüncüsü isteğe bağlıdır.
// Karşılaştırmada hangi özellikler öne çıksın: sistem türüne göre sıralanır.
const COMPARE_FIRST = {
  "assault-rifles": ["Kalibre", "Boş ağırlık", "Ağırlık", "Uzunluk", "Atış hızı", "Namlu uzunluğu"], "sniper-rifles": ["Kalibre", "Ağırlık", "Uzunluk", "Etkili menzil"], "machine-guns": ["Kalibre", "Ağırlık", "Atış hızı", "Uzunluk"], pistols: ["Kalibre", "Ağırlık", "Uzunluk", "Kapasite"],
  tanks: ["Mürettebat", "Ağırlık", "Ana silah", "Zırh", "Motor", "Azami hız"], "armored-vehicles": ["Mürettebat", "Ağırlık", "Zırh", "Motor", "Azami hız"], artillery: ["Kalibre", "Menzil", "Ağırlık", "Mürettebat"],
  "fighter-aircraft": ["Azami hız", "Kanat açıklığı", "Uzunluk", "Mürettebat", "Servis tavanı", "Menzil"], bombers: ["Azami hız", "Kanat açıklığı", "Mürettebat", "Menzil", "Servis tavanı"], helicopters: ["Mürettebat", "Azami hız", "Ana rotor çapı", "Menzil", "Servis tavanı"],
  drones: ["Kanat açıklığı", "Azami hız", "Menzil", "Havada/denizde kalış", "Servis tavanı"], "naval-systems": ["Deplasman", "Uzunluk", "Genişlik", "Mürettebat", "Azami hız", "Menzil"], "missile-defense": ["Menzil", "Azami hız", "Harp başlığı", "Güdüm", "Uçuş irtifası"]
};
Views.compare = (app, first) => {
  const options = (chosen, home) => {
    const groups = DB.categories.map(c => [c, U.inCategory(c.id)]).sort((x, y) => (y[0].id === home) - (x[0].id === home));
    return groups.map(([c, list]) => `<optgroup label="${c.name}${c.id === home ? " (aynı tür)" : ""}">${list.map(s => `<option value="${s.id}"${s.id === chosen ? " selected" : ""}>${U.esc(s.name)}</option>`).join("")}</optgroup>`).join("");
  };
  const ids = String(first || "").split(",").filter(id => U.find(id));
  const a = ids[0] || DB.systems[0].id;
  setTimeout(() => {
    const h1 = app.querySelector("h1"); if (!h1 || app.querySelector("#rndCmp")) return;
    const b = document.createElement("button");
    b.type = "button"; b.id = "rndCmp"; b.textContent = "Rastgele karşılaştırma";
    b.onclick = () => {
      const pool = DB.categories.map(c => U.inCategory(c.id).filter(x => x.img)).filter(l => l.length >= 2), list = pool[Math.floor(Math.random() * pool.length)];
      const one = list[Math.floor(Math.random() * list.length)], two = list.filter(x => x !== one)[Math.floor(Math.random() * (list.length - 1))];
      location.hash = `#/karsilastir/${one.id},${two.id}`;
    };
    h1.after(b);
  }, 0);
  const home = U.find(a).category;
  const b = U.find(ids[1]) || DB.systems.find(s => s.id !== a && s.category === home) || DB.systems.find(s => s.id !== a);
  const slot = (label, id) => `<select aria-label="${label}">${id === undefined || id === "" ? '<option value="">Üçüncü sistem ekle</option>' : ""}${options(id, home)}</select>`;
  app.innerHTML = `<h1>Karşılaştır</h1><div class="filters">${slot("Birinci sistem", a)}${slot("İkinci sistem", b.id)}${slot("Üçüncü sistem (isteğe bağlı)", ids[2] ? "" : undefined).replace(`value="${ids[2]}"`, `value="${ids[2]}" selected`)}</div>
    <p class="actions"><button type="button" id="shareCompare">Karşılaştırmayı paylaş</button></p>
    <label class="check"><input type="checkbox" id="onlyDiff"> Yalnızca farklı olanları göster</label><p id="count"></p><div class="scroll" id="out"></div>`;
  const years = s => s.year ? new Date().getFullYear() - s.year + " yıl" : "";
  const get = (s, k) => ({ "Kategori": U.cat(s.category), "Ülke": s.country, "Üretici": s.maker, "Hizmete giriş": s.yearLabel && s.yearLabel !== "Hizmete giriş" && s.year ? `${s.year} (${s.yearLabel.toLocaleLowerCase("tr")})` : s.year, "Aradan geçen süre": years(s), "Amaç": s.role, "Menzil": s.range, "Bilinen kullanıcı sayısı": s.users.length ? s.users.length + " ülke" : "", "Kullanıcı ülkeler": s.users.length ? s.users.slice(0, 8).join(", ") + (s.users.length > 8 ? " +" + (s.users.length - 8) : "") : "" }[k] ?? s.specs[k]);
  const run = () => {
    const list = [...app.querySelectorAll("select")].map(el => U.find(el.value)).filter(Boolean);
    const lead = (COMPARE_FIRST[list[0] && list[0].category] || []);
    const specKeys = [...new Set(list.flatMap(s => Object.keys(s.specs)))].sort((x, y) => (lead.indexOf(x) < 0 ? 99 : lead.indexOf(x)) - (lead.indexOf(y) < 0 ? 99 : lead.indexOf(y)));
    const keys = ["Kategori", "Ülke", "Üretici", "Hizmete giriş", "Aradan geçen süre", "Amaç", "Menzil", ...specKeys, "Bilinen kullanıcı sayısı", "Kullanıcı ülkeler"];
    const only = app.querySelector("#onlyDiff").checked;
    const empty = v => [null, undefined, ""].includes(v);
    const rows = keys.map(k => ({ k, v: list.map(s => get(s, k)) })).filter(r => r.v.some(v => !empty(r.v)) && r.v.some(v => !empty(v)));
    const shown = rows.filter(r => !only || new Set(r.v.map(String)).size > 1);
    const common = list.length > 1 ? list.map(s => s.users).reduce((x, y) => x.filter(c => y.includes(c))) : [];
    app.querySelector("#out").innerHTML = `<table class="compare"><tr><th></th>${list.map(s => `<td><a href="/sistem-${s.id}"><b>${U.esc(s.name)}</b></a></td>`).join("")}</tr>${
      shown.map(r => `<tr${new Set(r.v.map(String)).size > 1 ? ' class="diff"' : ""}><th>${U.esc(r.k)}</th>${r.v.map(v => `<td>${empty(v) ? '<span class="muted">Bilinmiyor</span>' : U.val(v)}</td>`).join("")}</tr>`).join("")}</table>`;
    const same = list.every(s => s.category === list[0].category);
    app.querySelector("#count").textContent = `${shown.length} özellik gösteriliyor. Farklı olan değerler vurgulanır.${same ? "" : " Sistemler farklı türde; ortak özellikler az olabilir."}${common.length ? " Ortak kullanıcılar: " + common.slice(0, 8).join(", ") + "." : ""}`;
  };
  const selects = [...app.querySelectorAll("select")];
  // Birinci sistem değişince ikinci ve üçüncü seçenekler yeni sistemin türüne göre yeniden sıralanır.
  selects[0].onchange = () => {
    const kind = U.find(selects[0].value).category, keep = selects.slice(1).map(el => el.value);
    const pick = DB.systems.find(s => s.id !== selects[0].value && s.category === kind);
    selects[1].innerHTML = options(pick && pick.id, kind);
    selects[2].innerHTML = '<option value="">Üçüncü sistem ekle</option>' + options("", kind);
    run();
  };
  selects.slice(1).forEach(el => el.onchange = run);
  app.querySelector("#onlyDiff").onchange = run;
  app.querySelector("#shareCompare").onclick = async e => {
    const url = location.origin + "/#/karsilastir/" + selects.map(el => el.value).filter(Boolean).join(",");
    try {
      if (navigator.share) await navigator.share({ title: "MilTech Encyclopedia: karşılaştırma", url });
      else { await navigator.clipboard.writeText(url); e.target.textContent = "Bağlantı kopyalandı"; }
    } catch (err) { /* vazgeçildi */ }
  };
  run();
};

Views.countries = (app, name) => {
  const tally = Countries.tally();
  if (!name) {
    const total = Object.keys(tally).length;
    app.innerHTML = `<h1>Ülkeler</h1>
      <input id="q" type="search" placeholder="${total} ülkede ara" aria-label="Ülke ara" autocomplete="off">
      <div class="chips" id="sorts"><a href="#" data-s="kita" class="on">Kıtaya göre</a><a href="#" data-s="made">En çok üreten</a><a href="#" data-s="used">En çok kullanan</a><a href="#" data-s="ad">A–Z</a></div>
      <div id="out"></div>`;
    let sort = "kita";
    const card = c => `<a href="#/ulkeler/${encodeURIComponent(c)}">${Countries.flag(c)}<b>${U.esc(c)}</b><small>${tally[c].made} üretim · ${tally[c].used} kullanım</small></a>`;
    const draw = () => {
      const q = U.norm(app.querySelector("#q").value.trim());
      const names = Object.keys(tally).filter(c => U.norm(c).includes(q));
      if (!names.length) { app.querySelector("#out").innerHTML = "<p>Bu adda ülke yok.</p>"; return; }
      if (sort === "kita") {
        app.querySelector("#out").innerHTML = [...Object.keys(CONTINENTS), "Uluslararası"].map(k => {
          const list = names.filter(c => Countries.continentOf(c) === k).sort((a, b) => tally[b].made - tally[a].made || a.localeCompare(b, "tr"));
          return list.length ? `<h2>${k} <small>${list.length} ülke</small></h2><div class="flags">${list.map(card).join("")}</div>` : "";
        }).join("");
      } else {
        const by = { made: (a, b) => tally[b].made - tally[a].made, used: (a, b) => tally[b].used - tally[a].used, ad: (a, b) => a.localeCompare(b, "tr") }[sort];
        app.querySelector("#out").innerHTML = `<div class="flags">${names.sort((a, b) => by(a, b) || a.localeCompare(b, "tr")).map(card).join("")}</div>`;
      }
    };
    app.querySelector("#q").oninput = draw;
    app.querySelector("#sorts").onclick = e => {
      const a = e.target.closest("[data-s]"); if (!a) return;
      e.preventDefault(); sort = a.dataset.s;
      app.querySelectorAll("#sorts a").forEach(x => x.classList.toggle("on", x === a));
      draw();
    };
    draw();
    return;
  }
  const made = DB.systems.filter(s => Countries.of(s).includes(name)), used = DB.systems.filter(s => (s.users || []).includes(name));
  const years = made.map(s => s.year).filter(Boolean).sort((a, b) => a - b);
  const byCat = id => made.filter(s => s.category === id);
  const cats = DB.categories.map(c => [c.name, byCat(c.id).length, c.id]).filter(r => r[1]).sort((a, b) => b[1] - a[1]);
  const facts = [["Ürettiği", made.length], ["Kullandığı", used.length], ["İlk sistem", years[0] || "—"], ["Son sistem", years[years.length - 1] || "—"]];
  const others = Object.keys(tally).filter(c => c !== name).sort((a, b) => tally[b].made - tally[a].made).slice(0, 80);
  app.innerHTML = `<a href="#/ulkeler">← Ülkeler</a><h1>${Countries.flag(name)} ${U.esc(name)}</h1>
    <p class="muted">${Countries.continentOf(name)}</p>
    <div class="facts">${facts.map(([k, v]) => `<div><b>${v}</b><span>${k}</span></div>`).join("")}</div>
    ${cats.length ? `<h2>Hangi türlerde güçlü</h2>${U.chart(cats.slice(0, 8).map(r => [r[0], r[1]]), c => "#/kategoriler/" + cats.find(r => r[0] === c)[2])}` : ""}
    <h2>Başka bir ülkeyle kıyasla</h2>
    <select id="vs" aria-label="Kıyaslanacak ülke"><option value="">Ülke seç</option>${others.map(c => `<option>${U.esc(c)}</option>`).join("")}</select>
    <div id="vsout"></div>
    <h2>Ürettiği sistemler</h2>
    <div class="chips" id="cf"><a href="#" data-c="" class="on">Tümü</a>${cats.map(r => `<a href="#" data-c="${U.esc(r[2])}">${U.esc(r[0])} (${r[1]})</a>`).join("")}</div>
    <div id="made"></div>
    <h2>Kullandığı sistemler (kayıtlı olanlar)</h2><div id="used"></div>`;
  const showMade = c => U.paged(app.querySelector("#made"), c ? byCat(c) : made, 20);
  showMade("");
  U.paged(app.querySelector("#used"), used, 20);
  app.querySelector("#cf").onclick = e => {
    const a = e.target.closest("[data-c]"); if (!a) return;
    e.preventDefault();
    app.querySelectorAll("#cf a").forEach(x => x.classList.toggle("on", x === a));
    showMade(a.dataset.c);
  };
  app.querySelector("#vs").onchange = e => {
    const other = e.target.value, box = app.querySelector("#vsout");
    if (!other) { box.innerHTML = ""; return; }
    const info = c => {
      const m = DB.systems.filter(s => Countries.of(s).includes(c)), yrs = m.map(s => s.year).filter(Boolean).sort((a, b) => a - b);
      const top = DB.categories.map(k => [k.name, m.filter(s => s.category === k.id).length]).sort((a, b) => b[1] - a[1])[0];
      return [tally[c].made, tally[c].used, yrs[0] || "—", yrs[yrs.length - 1] || "—", top && top[1] ? `${top[0]} (${top[1]})` : "—"];
    };
    const A = info(name), B = info(other), labels = ["Ürettiği sistem", "Kullandığı sistem", "İlk sistem yılı", "Son sistem yılı", "En çok üretilen tür"];
    const win = (i) => typeof A[i] === "number" && A[i] !== B[i] ? (A[i] > B[i] ? 0 : 1) : -1;
    box.innerHTML = `<table class="cmp"><tr><th></th><th>${U.esc(name)}</th><th><a href="#/ulkeler/${encodeURIComponent(other)}">${U.esc(other)}</a></th></tr>${labels.map((l, i) => `<tr><td>${l}</td><td${win(i) === 0 ? ' class="best"' : ""}>${A[i]}</td><td${win(i) === 1 ? ' class="best"' : ""}>${B[i]}</td></tr>`).join("")}</table>`;
  };
};

// Üreticiler: en çok sistemi olandan aza.
Views.makers = (app, name) => {
  const made = new Map();
  DB.systems.forEach(s => { if (s.maker) (made.get(s.maker) || made.set(s.maker, []).get(s.maker)).push(s); });
  if (name) {
    app.innerHTML = `<a href="#/ureticiler">← Üreticiler</a><h1>${U.esc(name)}</h1><div id="made"></div>`;
    U.paged(app.querySelector("#made"), U.sorted(made.get(name) || [], "old"));
    return;
  }
  const all = [...made].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0], "tr"));
  app.innerHTML = `<h1>Üreticiler</h1><input id="q" type="search" placeholder="${all.length} üreticide ara" aria-label="Üretici ara" autocomplete="off"><div class="box" id="makers"></div>`;
  const draw = q => {
    const list = all.filter(([m]) => U.norm(m).includes(U.norm(q.trim())));
    app.querySelector("#makers").innerHTML = list.slice(0, 100).map(([m, l]) => `<a class="row" href="#/ureticiler/${encodeURIComponent(m)}"><span>${U.esc(m)}</span><small>${l.length} sistem</small></a>`).join("") +
      (list.length > 100 ? `<p class="src">İlk 100 üretici gösteriliyor; diğerleri için ara.</p>` : list.length ? "" : `<p>Bu adda üretici yok.</p>`);
  };
  app.querySelector("#q").oninput = e => draw(e.target.value);
  draw("");
};

Views.stats = app => {
  const count = keys => Object.entries(keys.reduce((sum, k) => (sum[k] = (sum[k] || 0) + 1, sum), {}));
  const top = (keys, n) => count(keys).sort((a, b) => b[1] - a[1]).slice(0, n);
  const countries = U.countries(), makers = DB.systems.map(s => s.maker).filter(Boolean);
  const facts = [["Sistem", DB.systems.length], ["Üretici ülke", countries.length], ["Üretici", new Set(makers).size]];
  app.innerHTML = `<h1>İstatistikler</h1><div class="facts">${facts.map(([k, v]) => `<div><b>${v}</b><span>${k}</span></div>`).join("")}</div>
    <h2>Kategorilere göre</h2>${U.chart(DB.categories.map(c => [c.name, c.systems.length]), c => "#/kategoriler/" + DB.categories.find(x => x.name === c).id)}
    <h2>On yıllara göre</h2>${U.chart(count(DB.systems.filter(s => s.year).map(s => Math.floor(s.year / 10) * 10)).sort((a, b) => a[0] - b[0]), () => "#/zaman")}
    <h2>En çok üreten ülkeler</h2>${U.chart(top(DB.systems.flatMap(s => Countries.of(s)), 12), c => "#/ulkeler/" + encodeURIComponent(c))}
    <h2>En çok sistem kullanan ülkeler</h2>${U.chart(top(DB.systems.flatMap(s => s.users), 12), c => "#/ulkeler/" + encodeURIComponent(c))}
    <p class="muted">Sayılar bu sitedeki kayıtlara göredir; dünyadaki toplam envanteri göstermez.</p>`;
};

// Akış: rastgele sırayla, ekranı kaplayan kartlar; yukarı kaydırdıkça devam eder.
Views.feed = app => {
  const order = [...DB.systems];
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  app.innerHTML = `<div class="feed"></div>`;
  const feed = app.querySelector(".feed");
  let shown = 0;
  const more = () => {
    feed.insertAdjacentHTML("beforeend", order.slice(shown, shown += 6).map(s => `<article><span class="ph" data-g="${U.key(s.category)}"><img src="${U.esc(s.img)}" alt="" loading="lazy" onload="this.parentNode.classList.add('ok')"></span>
      <div class="cap"><small>${U.esc(U.cat(s.category))}</small><h2>${U.esc(s.name)}</h2><p>${U.esc([s.role, s.country, s.year].filter(Boolean).join(", "))}</p>
      <a class="btn" href="/sistem-${s.id}">İncele</a> <button type="button" data-fav="${s.id}"></button></div></article>`).join(""));
    markFavorites();
  };
  feed.onscroll = () => { if (feed.scrollTop + feed.clientHeight * 3 > feed.scrollHeight) more(); };
  more();
};

Views.favorites = (app, shared) => {
  // Paylaşılan bağlantı: #/favoriler/id1,id2 → liste gösterilir, istenirse favorilere eklenir.
  if (shared) {
    const ids = shared.split(",").map(decodeURIComponent), list = ids.map(U.find).filter(Boolean);
    app.innerHTML = `<h1>Paylaşılan liste</h1><p class="muted">${list.length} sistem</p><button type="button" class="primary" id="take">Hepsini favorilerime ekle</button>${U.cards(list)}`;
    app.querySelector("#take").onclick = e => {
      const next = [...new Set([...getFavorites(), ...list.map(s => s.id)])];
      try { localStorage.setItem("fav", JSON.stringify(next)); } catch (err) {}
      e.target.textContent = "Eklendi"; location.hash = "#/favoriler";
    };
    return;
  }
  const list = getFavorites().map(U.find).filter(Boolean);
  let seen = []; try { seen = JSON.parse(localStorage.getItem("seen") || "[]"); } catch (e) {}
  const seenSet = new Set(seen);
  const progress = DB.categories.map(c => [c.name, c.systems.filter(x => seenSet.has(x.id)).length, c.systems.length, c.id]).filter(r => r[1]);
  app.innerHTML = `<h1>Favoriler</h1>${list.length ? `<div class="chips"><a href="#" id="shareFav">Listeyi paylaş</a>${list.length > 1 ? `<a href="#/karsilastir/${list.slice(0, 3).map(s => s.id).join(",")}">İlk ${Math.min(3, list.length)} tanesini karşılaştır</a>` : ""}<a href="#" id="clearFav">Hepsini sil</a></div>${U.cards(list)}` : `<p class="box">Henüz favori yok. Bir sistemin sayfasında ☆ düğmesine dokun, ya da karta uzun bas.</p>`}
    <h2>Keşif ilerlemen</h2><p class="muted">${seen.length} sistem inceledin.</p>
    ${progress.length ? `<div class="box">${progress.map(([n, k, t, id]) => `<a class="bar" href="#/kategoriler/${id}"><span>${U.esc(n)}</span><i style="width:${Math.max(3, k / t * 100)}%"></i><span>${k}/${t}</span></a>`).join("")}</div>` : `<p class="box">Sistem sayfalarını açtıkça burada kategori kategori ilerlemen görünür.</p>`}`;
  const share = app.querySelector("#shareFav");
  if (share) share.onclick = async e => {
    e.preventDefault();
    const url = location.origin + "/#/favoriler/" + list.map(s => s.id).join(",");
    try { if (navigator.share) await navigator.share({ title: "MilTech Encyclopedia: favorilerim", url }); else { await navigator.clipboard.writeText(url); e.target.textContent = "Bağlantı kopyalandı"; } } catch (err) { /* vazgeçildi */ }
  };
  const clear = app.querySelector("#clearFav");
  if (clear) clear.onclick = e => {
    e.preventDefault();
    if (!confirm("Tüm favoriler silinsin mi?")) return;
    try { localStorage.setItem("fav", "[]"); } catch (err) {}
    Views.favorites(app);
  };
};

Views.timeline = app => {
  const dated = DB.systems.filter(s => s.year).sort((a, b) => a.year - b.year);
  const decade = s => Math.floor(s.year / 10) * 10;
  const lo = dated[0].year, hi = dated[dated.length - 1].year;
  app.innerHTML = `<h1>Zaman Çizelgesi</h1><div class="slider"><label for="yr">Yıl seç: <b id="yv">${hi}</b></label><input id="yr" type="range" min="${lo}" max="${hi}" value="${hi}"><div id="yout"></div></div>` + [...new Set(dated.map(decade))].map(d =>
    `<details data-d="${d}"><summary><h3>${d} – ${d + 9} (${dated.filter(s => decade(s) === d).length})</h3></summary><div></div></details>`).join("");
  const yr = app.querySelector("#yr"), drawYear = () => {
    const y = +yr.value, list = dated.filter(x => x.year === y);
    app.querySelector("#yv").textContent = y;
    app.querySelector("#yout").innerHTML = (list.length ? `<p class="muted">${list.length} sistem</p>` : '<p class="muted">Bu yılda hizmete giren kayıtlı sistem yok.</p>') + '<div id="ylist"></div>';
    if (list.length) U.paged(app.querySelector("#ylist"), list, 12);
  };
  yr.oninput = drawYear; drawYear();
  app.querySelectorAll("details").forEach(el => el.ontoggle = () => {
    if (el.open && !el.lastChild.innerHTML) U.paged(el.lastChild, dated.filter(s => decade(s) === +el.dataset.d));
  });
};

// Üyelik: giriş, kayıt ve hesap yönetimi.
Views.account = (app, param) => {
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const draw = () => {
    const user = Account.user;
    if (!user) {
      app.innerHTML = `<h1>Hesap</h1><p class="muted">Üye ol, favorilerin, notların ve ayarların tüm cihazlarında aynı olsun. Üyelik ücretsizdir.</p>
        <div class="chips"><a href="#" data-mode="login" aria-pressed="${param !== 'uye'}">Giriş yap</a><a href="#" data-mode="register" aria-pressed="${param === 'uye'}">Üye ol</a></div>
        <form id="acct" autocomplete="on"><label>Kullanıcı adı<input name="user" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="24" required placeholder="3–24 harf, rakam veya _"></label>
        <label>Parola<input name="pass" type="password" autocomplete="current-password" minlength="8" maxlength="128" required placeholder="En az 8 karakter"></label>
        <p class="muted" id="hint">E-posta istemiyoruz. Bu yüzden parolanı unutursan sıfırlayamayız; güvenli bir yere not et.</p>
        <button type="submit" class="primary">${param === 'uye' ? "Üye ol" : "Giriş yap"}</button><p id="msg" class="muted" role="status"></p></form>
        <p class="muted">Üye olmasan da site eskisi gibi çalışır; bilgilerin yalnızca bu cihazda kalır. <a href="/gizlilik">Gizlilik</a></p>`;
      let mode = param === "uye" ? "register" : "login";
      const form = app.querySelector("#acct");
      form.pass.autocomplete = mode === "login" ? "current-password" : "new-password";
      app.querySelectorAll("[data-mode]").forEach(a => a.onclick = e => {
        e.preventDefault(); mode = a.dataset.mode;
        app.querySelectorAll("[data-mode]").forEach(x => x.setAttribute("aria-pressed", x === a));
        form.querySelector("button").textContent = mode === "login" ? "Giriş yap" : "Üye ol";
        form.pass.autocomplete = mode === "login" ? "current-password" : "new-password";
      });
      form.onsubmit = async e => {
        e.preventDefault();
        const b = form.querySelector("button"), msg = app.querySelector("#msg");
        b.disabled = true; msg.textContent = "Bekle…";
        const r = await Account.login(mode, form.user.value.trim().toLowerCase(), form.pass.value);
        b.disabled = false;
        if (r.ok) { toast(mode === "login" ? "Giriş yapıldı" : "Üyelik oluşturuldu"); draw(); } else msg.textContent = (r.data && r.data.error) || "Bir sorun oldu.";
      };
      return;
    }
    const at = Account.at ? new Date(Number(Account.at)).toLocaleString("tr-TR") : "henüz değil";
    app.innerHTML = `<h1>Hesabım</h1><div class="box"><b>${esc(user)}</b><p class="muted">Son eşitleme: ${at}</p>
      <p class="muted">Favorilerin, notların, karşılaştırma sepetin ve ayarların hesabınla eşitlenir.</p>
      <div class="chips"><a href="#" id="syncnow">Şimdi eşitle</a><a href="#" id="logout">Çıkış yap</a></div></div>
      <h2>Parolayı değiştir</h2><form id="pw"><input name="old" type="password" autocomplete="current-password" placeholder="Eski parola" required><input name="new" type="password" autocomplete="new-password" minlength="8" placeholder="Yeni parola (en az 8 karakter)" required><button type="submit">Değiştir</button><p id="pwm" class="muted" role="status"></p></form>
      <h2>Hesabı sil</h2><p class="muted">Hesabın ve eşitlenmiş verilerin sunucudan silinir. Bu cihazdaki bilgiler kalır.</p>
      <form id="del"><input name="pass" type="password" autocomplete="current-password" placeholder="Parolan" required><button type="submit">Hesabımı sil</button><p id="delm" class="muted" role="status"></p></form>`;
    app.querySelector("#syncnow").onclick = async e => { e.preventDefault(); const r = await Account.push(); toast(r && r.ok ? "Eşitlendi" : "Eşitlenemedi"); draw(); };
    app.querySelector("#logout").onclick = async e => { e.preventDefault(); await Account.logout(); toast("Çıkış yapıldı"); draw(); };
    app.querySelector("#pw").onsubmit = async e => {
      e.preventDefault(); const f = e.target;
      const r = await Account.api("password", "POST", { old: f.old.value, new: f.new.value });
      app.querySelector("#pwm").textContent = r.ok ? "Parola değişti. Diğer cihazlardaki oturumlar kapatıldı." : (r.data.error || "Bir sorun oldu."); if (r.ok) f.reset();
    };
    app.querySelector("#del").onsubmit = async e => {
      e.preventDefault();
      if (!confirm("Hesabın kalıcı olarak silinecek. Emin misin?")) return;
      const r = await Account.api("delete", "POST", { pass: e.target.pass.value });
      if (r.ok) { await Account.logout(); toast("Hesap silindi"); draw(); } else app.querySelector("#delm").textContent = r.data.error || "Bir sorun oldu.";
    };
  };
  app.innerHTML = '<h1>Hesap</h1><p class="muted">Yükleniyor…</p>';
  Account.ready.then(draw);
  Account.listeners.length = 0; Account.listeners.push(() => { if (location.hash.startsWith("#/hesap") && !app.querySelector("input:focus")) { /* sayfa açıkken yeniden çizme */ } });
};
