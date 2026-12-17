// Favoriler (yalnızca bu cihazda saklanır) ve paylaş düğmesi.
// Kısa bildirim (alt çubuğun üstünde belirir)
function toast(text) {
  let t = document.getElementById("toast");
  if (!t) { t = document.createElement("div"); t.id = "toast"; t.setAttribute("role", "status"); document.body.append(t); }
  t.textContent = text; t.classList.add("show");
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("show"), 1800);
}
function getFavorites() {
  try { return JSON.parse(localStorage.getItem("fav") || "[]"); } catch (e) { return []; }
}
function markFavorites() {
  const list = getFavorites();
  document.querySelectorAll("[data-fav]").forEach(b => {
    b.textContent = list.includes(b.dataset.fav) ? "★ Favorilerde" : "☆ Favorilere ekle";
  });
}
// Açık / koyu tema
document.addEventListener("click", e => {
  if (!e.target.closest("[data-theme-toggle]")) return;
  const root = document.documentElement;
  const next = root.dataset.theme === "light" ? "dark" : "light";
  root.dataset.theme = next;
  try { localStorage.setItem("theme", next); } catch (err) {}
});
// Son bakılan sistemler
function getRecent() {
  try { return JSON.parse(localStorage.getItem("recent") || "[]"); } catch (e) { return []; }
}
(() => {
  const current = document.querySelector("main [data-fav]");
  if (!current) return;
  const id = current.dataset.fav;
  try { localStorage.setItem("recent", JSON.stringify([id, ...getRecent().filter(x => x !== id)].slice(0, 4))); } catch (e) {}
  try { const seen = JSON.parse(localStorage.getItem("seen") || "[]"); if (!seen.includes(id)) localStorage.setItem("seen", JSON.stringify([...seen, id].slice(-5000))); } catch (e) {}
})();
document.addEventListener("click", async e => {
  const reason = e.target.closest("[data-report] button");
  if (reason) {
    const box = reason.closest("[data-report]");
    let ok = false;
    try { ok = (await fetch("/api/report", { method: "POST", body: JSON.stringify({ id: box.dataset.report, reason: reason.value }) })).ok; } catch (err) {}
    box.innerHTML = `<summary>${ok ? "Teşekkürler, bildirildi" : "Gönderilemedi, sayfayı yenileyip tekrar dene"}</summary>`;
  }
  const fav = e.target.closest("[data-fav]");
  if (fav) {
    const list = getFavorites(), id = fav.dataset.fav;
    const next = list.includes(id) ? list.filter(x => x !== id) : [...list, id];
    try { localStorage.setItem("fav", JSON.stringify(next)); } catch (err) {}
    markFavorites();
    toast(next.includes(id) ? "Favorilere eklendi" : "Favorilerden çıkarıldı");
  }
  const share = e.target.closest("[data-share]");
  if (share) {
    try {
      if (navigator.share) await navigator.share({ title: document.title, url: location.href });
      else { await navigator.clipboard.writeText(location.href); share.textContent = "Bağlantı kopyalandı"; }
    } catch (err) { /* kullanıcı vazgeçti */ }
  }
});
markFavorites();

// Ziyaret sayacı: sayfa adresi, gelinen sitenin adı ve dokunmatik ekran bilgisi gönderilir. Panele giriş yapılan cihaz sayılmaz.
(() => {
  const path = location.pathname.replace(/\.html$/, "").replace(/^\/index$/, "/");
  let visit = 1;
  try {
    if (localStorage.getItem("nocount")) return;
    visit = sessionStorage.getItem("seen") ? 0 : 1;
    sessionStorage.setItem("seen", "1");
  } catch (e) {}
  let from = "";
  try { const host = document.referrer && new URL(document.referrer).hostname; if (host !== location.hostname) from = host; } catch (e) {}
  fetch("/api/hit", { method: "POST", body: JSON.stringify({ path, visit, from, touch: navigator.maxTouchPoints > 1 }), keepalive: true }).catch(() => {});
})();

// Kaydırdıkça: kartlar görününce belirir, üstte okuma çubuğu ilerler, kapak fotoğrafı yavaş kayar.
(() => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const bar = document.createElement("div");
  bar.id = "bar";
  document.body.append(bar);
  let frame = 0;
  const update = () => {
    frame = 0;
    const max = document.documentElement.scrollHeight - innerHeight, y = scrollY;
    bar.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`;
  };
  addEventListener("scroll", () => { frame = frame || requestAnimationFrame(update); }, { passive: true });
  if (!("IntersectionObserver" in window)) return;
  const seen = new IntersectionObserver(list => list.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add("in");
    seen.unobserve(e.target);
  }), { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
  const scan = () => document.querySelectorAll(".list>*:not(.rv),.rail .slide:not(.rv),.ranked>*:not(.rv),.facts>*:not(.rv)").forEach((el, i) => {
    el.classList.add("rv");
    el.style.setProperty("--d", (i % 4) * 0.05 + "s");
    seen.observe(el);
  });
  scan();
  const app = document.getElementById("app") || document.body;
  let queued = 0;
  new MutationObserver(() => { clearTimeout(queued); queued = setTimeout(scan, 30); }).observe(app, { childList: true, subtree: true });
})();
// Aşağı kaydırınca alt çubuk saklanır, yukarı kaydırınca geri gelir; uzun sayfada "Yukarı" düğmesi çıkar.
(() => {
  const tabs = document.querySelector(".tabs");
  const up = document.createElement("button");
  up.id = "up"; up.type = "button"; up.setAttribute("aria-label", "Yukarı çık"); up.textContent = "↑";
  up.onclick = () => scrollTo({ top: 0, behavior: "smooth" });
  document.body.append(up);
  let last = scrollY, tick = 0;
  addEventListener("scroll", () => {
    if (tick) return;
    tick = requestAnimationFrame(() => {
      tick = 0;
      const y = scrollY, d = y - last;
      if (Math.abs(d) > 8) {
        if (tabs) tabs.classList.toggle("hide", d > 0 && y > 200);
        last = y;
      }
      up.classList.toggle("show", y > 1200 && d < 0);
    });
  }, { passive: true });
})();
// Alt menü: "Daha" sayfası, favori sayacı, açık sekmeye dokununca en üste çıkma.
(() => {
  const tabs = document.querySelector(".tabs");
  if (!tabs) return;
  const dots = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/></svg>';
  const more = document.createElement("a");
  more.href = "#daha"; more.id = "more-tab"; more.setAttribute("role", "button");
  more.innerHTML = dots + "Daha";
  tabs.append(more);
  const items = [["/#/akis", "Akış", "Kaydırarak göz at"], ["/#/ulkeler", "Ülkeler", "Ülkeye göre sistemler"], ["/#/ureticiler", "Üreticiler", "Firmalar ve sistemleri"], ["/#/zaman", "Zaman çizelgesi", "Yıllara göre"], ["/#/istatistik", "İstatistikler", "Sayılarla katalog"]];
  const sheet = document.createElement("div");
  sheet.id = "sheet"; sheet.hidden = true;
  sheet.innerHTML = `<div class="back"></div><div class="panel" role="dialog" aria-label="Daha fazla"><i class="grip"></i>
    <div class="grid">${items.map(([h, t, d]) => `<a href="${h}"><b>${t}</b><small>${d}</small></a>`).join("")}
    <a href="#" data-rnd><b>Rastgele sistem</b><small>Sürpriz bir sistem aç</small></a>
    <a href="#" data-theme-toggle><b>Tema</b><small>Açık / koyu</small></a>
    <div class="size"><div class="row"><b>Yazı boyutu <em id="szv">%100</em></b><span><button type="button" data-size="-10" aria-label="Yazıyı küçült">A−</button><button type="button" data-size="10" aria-label="Yazıyı büyüt">A+</button><button type="button" data-size="0" aria-label="Sıfırla">Sıfırla</button></span></div>
      <div class="szbar"><i id="szfill"></i></div><p id="szprev">Örnek: Bu sistem 1978 yılında hizmete girdi.</p></div>
    <div class="tip" id="seen"></div>
    ${matchMedia("(display-mode: standalone)").matches || navigator.standalone ? "" : '<div class="tip">Uygulama gibi kullan: Safari’de Paylaş, sonra Ana Ekrana Ekle.</div>'}
    <div class="tip">Klavye: / ara, r rastgele, t tema.</div></div></div>`;
  document.body.append(sheet);
  sheet.querySelector(".grid").prepend(sheet.querySelector(".size"));
  // Yazı boyutu: yüzde, çubuk ve canlı örnek yazıyla gösterilir.
  const setSize = (v, say) => {
    v = Math.max(80, Math.min(140, v));
    document.documentElement.style.setProperty("--tz", v / 100);
    try { localStorage.setItem("ts", v); } catch (err) {}
    sheet.querySelector("#szv").textContent = "%" + v;
    sheet.querySelector("#szfill").style.width = (v - 80) / 60 * 100 + "%";
    if (say) { const p = sheet.querySelector("#szprev"); p.classList.remove("pop"); void p.offsetWidth; p.classList.add("pop"); }
  };
  try { setSize(Number(localStorage.getItem("ts") || 100)); } catch (e) {}
  const close = () => { sheet.classList.remove("open"); more.classList.remove("on"); setTimeout(() => { if (!sheet.classList.contains("open")) sheet.hidden = true; }, 250); };
  const open = () => { try { const n = JSON.parse(localStorage.getItem("seen") || "[]").length; sheet.querySelector("#seen").textContent = n ? `Şimdiye kadar ${n} sistem inceledin.` : "Henüz bir sistem incelemedin."; } catch (e) {} sheet.hidden = false; void sheet.offsetWidth; sheet.classList.add("open"); more.classList.add("on"); };
  more.onclick = e => { e.preventDefault(); sheet.classList.contains("open") ? close() : open(); };
  sheet.querySelector(".back").onclick = close;
  sheet.addEventListener("click", e => {
    const sz = e.target.closest("[data-size]");
    if (sz) {
      const step = Number(sz.dataset.size);
      setSize(step === 0 ? 100 : Number(localStorage.getItem("ts") || 100) + step, true);
      return;
    }
    const a = e.target.closest("a"); if (!a) return;
    if (a.hasAttribute("data-rnd")) {
      e.preventDefault();
      const l = (typeof DB !== "undefined" ? DB.systems : []).filter(x => x.img);
      if (l.length) location.href = "/sistem-" + l[Math.floor(Math.random() * l.length)].id;
    } else if (a.hasAttribute("data-theme-toggle")) e.preventDefault();
    else close();
  });
  addEventListener("keydown", e => { if (e.key === "Escape") close(); });
  addEventListener("hashchange", close);
  // Favori sayacı
  const fav = tabs.querySelector('a[href="/#/favoriler"]');
  const count = () => {
    if (!fav) return;
    let b = fav.querySelector(".badge");
    const n = getFavorites().length;
    if (!n) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement("em"); b.className = "badge"; fav.append(b); }
    b.textContent = n > 99 ? "99+" : n;
  };
  count();
  document.addEventListener("click", () => setTimeout(count, 60));
  addEventListener("storage", count);
  // Açık sekmeye tekrar dokununca en üste çık
  tabs.addEventListener("click", e => {
    const a = e.target.closest("a");
    if (a && a.classList.contains("on") && a.id !== "more-tab") { e.preventDefault(); scrollTo({ top: 0, behavior: "smooth" }); }
  });
})();

// Sistem sayfası: kişisel not ve bilgileri kopyala.
(() => {
  const fav = document.querySelector("main [data-fav]");
  if (!fav) return;
  const id = fav.dataset.fav, actions = fav.closest(".actions");
  const copy = document.createElement("button");
  copy.type = "button"; copy.textContent = "Bilgileri kopyala";
  copy.onclick = async () => {
    const rows = [...document.querySelectorAll(".info > div")].map(d => `${d.querySelector("dt").textContent}: ${d.querySelector("dd").textContent}`);
    const text = `${document.querySelector("h1").textContent}\n${rows.join("\n")}\n${location.href}`;
    try { await navigator.clipboard.writeText(text); copy.textContent = "Kopyalandı"; toast("Bilgiler panoya kopyalandı"); } catch (e) { copy.textContent = "Kopyalanamadı"; }
    setTimeout(() => copy.textContent = "Bilgileri kopyala", 1800);
  };
  if (actions) actions.append(copy);
  const note = document.createElement("details");
  note.className = "note";
  let saved = ""; try { saved = localStorage.getItem("note:" + id) || ""; } catch (e) {}
  note.open = !!saved;
  note.innerHTML = '<summary>Notum</summary><textarea rows="4" maxlength="1500" placeholder="Bu sisteme not al (yalnızca bu cihazda saklanır)" aria-label="Notum"></textarea>';
  const box = note.querySelector("textarea");
  box.value = saved;
  box.oninput = () => { try { box.value ? localStorage.setItem("note:" + id, box.value) : localStorage.removeItem("note:" + id); } catch (e) {} };
  const where = document.querySelector(".complain");
  if (where) where.before(note);
})();
// Klavye kısayolları: / ara, r rastgele sistem, t tema.
document.addEventListener("keydown", e => {
  if (e.metaKey || e.ctrlKey || e.altKey || /input|textarea|select/i.test(e.target.tagName)) return;
  if (e.key === "/") { e.preventDefault(); const q = document.querySelector("#q, input[type=search]"); if (q) q.focus(); else location.href = "/#/ara"; }
  else if (e.key === "r") { const l = typeof DB !== "undefined" ? DB.systems.filter(x => x.img) : []; if (l.length) location.href = "/sistem-" + l[Math.floor(Math.random() * l.length)].id; }
  else if (e.key === "t") { const b = document.querySelector("[data-theme-toggle]"); if (b) b.click(); }
});
// Çevrimdışı uyarısı
(() => {
  const bar = document.createElement("div");
  bar.id = "offline"; bar.hidden = navigator.onLine !== false; bar.textContent = "Çevrimdışısın. Bazı bilgiler yüklenmeyebilir.";
  document.body.append(bar);
  addEventListener("offline", () => bar.hidden = false);
  addEventListener("online", () => bar.hidden = true);
})();
// Arama kutuları: geçmiş aramalar
(() => {
  const KEY = "qhist", get = () => { try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (e) { return []; } };
  const enhance = input => {
    if (input.dataset.x) return;
    input.dataset.x = 1;
    const wrap = document.createElement("div");
    wrap.className = "sw";
    input.before(wrap); wrap.append(input);
    const hist = document.createElement("div");
    hist.className = "hist"; hist.hidden = true;
    wrap.after(hist);
    const show = () => {
      const list = get().filter(x => x !== input.value);
      hist.innerHTML = list.map(x => `<button type="button">${x.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]))}</button>`).join("");
      hist.hidden = !list.length || !!input.value;
    };
    input.addEventListener("focus", show);
    input.addEventListener("input", () => { if (input.value) hist.hidden = true; else show(); });
    input.addEventListener("change", () => {
      const q = input.value.trim(); if (q.length < 2) return;
      try { localStorage.setItem(KEY, JSON.stringify([q, ...get().filter(x => x !== q)].slice(0, 6))); } catch (e) {}
    });
    hist.onclick = ev => { const b = ev.target.closest("button"); if (!b) return; input.value = b.textContent; input.dispatchEvent(new Event("input", { bubbles: true })); hist.hidden = true; input.focus(); };
  };
  const scan = () => document.querySelectorAll("input[type=search]").forEach(enhance);
  scan();
  new MutationObserver(scan).observe(document.getElementById("app") || document.body, { childList: true, subtree: true });
})();
// Karşılaştırma sepeti (en fazla 3 sistem): sistem sayfasından eklenir, Karşılaştır sekmesi bunları açar.
(() => {
  const read = () => { try { return JSON.parse(localStorage.getItem("cmp") || "[]"); } catch (e) { return []; } };
  const write = list => { try { localStorage.setItem("cmp", JSON.stringify(list.slice(-3))); } catch (e) {} };
  const tab = document.querySelector('.tabs a[href="/#/karsilastir"]');
  const badge = () => {
    if (!tab) return;
    let b = tab.querySelector(".badge");
    const n = read().length;
    if (!n) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement("em"); b.className = "badge"; tab.append(b); }
    b.textContent = n;
  };
  badge();
  if (tab) tab.addEventListener("click", e => {
    const list = read();
    if (!list.length || tab.classList.contains("on") && location.hash.split("/")[2]) return;
    e.preventDefault();
    location.href = "/#/karsilastir/" + list.join(",");
  });
  const fav = document.querySelector("main [data-fav]");
  if (!fav || !fav.closest(".actions")) return;
  const id = fav.dataset.fav, add = document.createElement("button");
  add.type = "button";
  const label = () => { const on = read().includes(id); add.textContent = on ? "Sepetten çıkar" : "Karşılaştırma sepetine ekle"; add.classList.toggle("on", on); };
  add.onclick = () => { const list = read(); const had = list.includes(id); write(had ? list.filter(x => x !== id) : [...list, id]); label(); badge(); toast(had ? "Sepetten çıkarıldı" : "Karşılaştırma sepetine eklendi"); };
  label();
  fav.closest(".actions").append(add);
})();
// Sistem sayfasında yana kaydırma: sola önceki, sağa sonraki sistem.
(() => {
  const pager = document.querySelector(".pager");
  if (!pager) return;
  const [prev, next] = pager.querySelectorAll("a");
  let x0 = 0, y0 = 0, t0 = 0;
  document.addEventListener("touchstart", e => { const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; t0 = Date.now(); }, { passive: true });
  document.addEventListener("touchend", e => {
    if (e.target.closest("input,textarea,.rail,.covers,table,.feed")) return;
    const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
    if (Date.now() - t0 > 500 || Math.abs(dx) < 110 || Math.abs(dy) > Math.abs(dx) * 0.5) return;
    const to = dx < 0 ? next : prev;
    if (to) location.href = to.getAttribute("href");
  }, { passive: true });
})();
// Sistem sayfasında kapak geçilince küçük bir başlık çubuğu: ad ve favori düğmesi.
(() => {
  const cover = document.querySelector(".cover"), fav = document.querySelector("main [data-fav]");
  if (!cover || !fav || !("IntersectionObserver" in window)) return;
  const bar = document.createElement("div");
  bar.id = "mini"; bar.hidden = true;
  bar.innerHTML = `<b></b><button type="button" aria-label="Favori">☆</button>`;
  bar.querySelector("b").textContent = document.querySelector("h1").textContent;
  document.body.append(bar);
  const star = bar.querySelector("button");
  star.onclick = () => fav.click();
  const sync = () => { star.textContent = /Favorilerde/.test(fav.textContent) ? "★" : "☆"; };
  new MutationObserver(sync).observe(fav, { childList: true, characterData: true, subtree: true });
  sync();
  new IntersectionObserver(([e]) => { bar.hidden = e.isIntersecting; bar.classList.toggle("show", !e.isIntersecting); }, { rootMargin: "-60px 0px 0px 0px" }).observe(cover);
})();
// Liste görünümü: ızgara ya da satır (Daha sayfasından değişir).
(() => {
  const apply = on => document.body.classList.toggle("rows", on);
  let on = false; try { on = localStorage.getItem("rows") !== "0"; } catch (e) {}
  apply(on);
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-rows]"); if (!b) return;
    e.preventDefault();
    on = !on; apply(on);
    try { localStorage.setItem("rows", on ? "1" : "0"); } catch (err) {}
    b.querySelector("small").textContent = on ? "Şu an: satır" : "Şu an: ızgara";
  });
  const sheet = document.getElementById("sheet");
  const grid = sheet && sheet.querySelector(".grid");
  if (grid) {
    const a = document.createElement("a");
    a.href = "#"; a.setAttribute("data-rows", "");
    a.innerHTML = `<b>Liste görünümü</b><small>${on ? "Şu an: satır" : "Şu an: ızgara"}</small>`;
    grid.append(a);
  }
})();

// 1) Görülen sistemlere işaret, 5) karta uzun basınca favori
(() => {
  const root = document.getElementById("app") || document.body;
  const mark = () => {
    let seen; try { seen = new Set(JSON.parse(localStorage.getItem("seen") || "[]")); } catch (e) { return; }
    root.querySelectorAll("a.card:not([data-v]),a.slide:not([data-v])").forEach(a => {
      a.dataset.v = 1;
      const id = (a.getAttribute("href") || "").replace(/^\/?sistem-/, "").replace(/\.html$/, "");
      if (seen.has(id)) a.classList.add("seen");
    });
  };
  mark();
  new MutationObserver(mark).observe(root, { childList: true, subtree: true });
  let timer = 0, target = null, moved = false, fired = false;
  root.addEventListener("touchstart", e => {
    target = e.target.closest("a.card,a.slide"); moved = fired = false;
    if (!target) return;
    timer = setTimeout(() => {
      const id = target.getAttribute("href").replace(/^\/?sistem-/, "").replace(/\.html$/, "");
      const list = getFavorites(), next = list.includes(id) ? list.filter(x => x !== id) : [...list, id];
      try { localStorage.setItem("fav", JSON.stringify(next)); } catch (err) {}
      fired = true; markFavorites();
      toast(next.includes(id) ? "Favorilere eklendi" : "Favorilerden çıkarıldı");
    }, 550);
  }, { passive: true });
  root.addEventListener("touchmove", () => { moved = true; clearTimeout(timer); }, { passive: true });
  root.addEventListener("touchend", () => clearTimeout(timer), { passive: true });
  root.addEventListener("click", e => { if (fired) { e.preventDefault(); e.stopPropagation(); fired = false; } }, true);
})();
// 3) Fotoğrafı büyüt: kapağa dokununca tam ekran
(() => {
  const img = document.querySelector(".cover>img");
  if (!img) return;
  img.style.cursor = "zoom-in";
  img.addEventListener("click", () => {
    const box = document.createElement("div");
    box.id = "zoom"; box.innerHTML = `<img src="${img.src}" alt="">`;
    box.onclick = () => box.remove();
    document.body.append(box);
  });
  addEventListener("keydown", e => { if (e.key === "Escape") { const z = document.getElementById("zoom"); if (z) z.remove(); } });
})();
// 4) Bölüm çipleri, 8) okuma süresi, 9) bilgi doluluğu
(() => {
  const main = document.querySelector("main"), h1 = document.querySelector("main h1, .cover h1");
  if (!main || !document.querySelector(".cover") || !h1) return;
  const heads = [...main.querySelectorAll(":scope > h2")];
  if (heads.length > 1) {
    const nav = document.createElement("nav");
    nav.className = "jump";
    heads.forEach((h, i) => { h.id = h.id || "b" + i; const a = document.createElement("a"); a.href = "#" + h.id; a.textContent = h.textContent.replace(/\(.*\)/, "").trim(); a.onclick = e => { e.preventDefault(); h.scrollIntoView({ behavior: "smooth", block: "start" }); }; nav.append(a); });
    document.querySelector(".cover").after(nav);
  }
  const cells = [...document.querySelectorAll(".info > div")];
  const full = cells.filter(d => !d.querySelector(".na")).length;
  const words = [...main.querySelectorAll("p")].map(p => p.textContent.trim().split(/\s+/).length).reduce((a, b) => a + b, 0);
  const strip = document.createElement("p");
  strip.className = "meter";
  strip.innerHTML = `<span>Bilgi doluluğu %${cells.length ? Math.round(full / cells.length * 100) : 0}</span><i><b style="width:${cells.length ? Math.round(full / cells.length * 100) : 0}%"></b></i><span>${Math.max(1, Math.round(words / 180))} dk okuma</span>`;
  (document.querySelector(".jump") || document.querySelector(".cover")).after(strip);
})();
// 7) Sepeti temizle, 10) okunaklı yazı
(() => {
  const sheet = document.getElementById("sheet"), grid = sheet && sheet.querySelector(".grid");
  if (!grid) return;
  const clear = document.createElement("a");
  clear.href = "#"; clear.setAttribute("data-clear", "");
  clear.innerHTML = "<b>Sepeti temizle</b><small>Karşılaştırma sepeti</small>";
  const plain = document.createElement("a");
  plain.href = "#"; plain.setAttribute("data-plain", "");
  let on = false; try { on = localStorage.getItem("plain") === "1"; } catch (e) {}
  document.documentElement.classList.toggle("plain", on);
  plain.innerHTML = `<b>Okunaklı yazı</b><small>${on ? "Açık" : "Kapalı"}</small>`;
  grid.append(plain, clear);
  grid.addEventListener("click", e => {
    if (e.target.closest("[data-clear]")) {
      e.preventDefault();
      try { localStorage.removeItem("cmp"); } catch (err) {}
      document.querySelectorAll(".tabs .badge").forEach(b => { if (b.parentNode.getAttribute("href") === "/#/karsilastir") b.remove(); });
      toast("Karşılaştırma sepeti boşaltıldı");
    } else if (e.target.closest("[data-plain]")) {
      e.preventDefault(); on = !on;
      document.documentElement.classList.toggle("plain", on);
      try { localStorage.setItem("plain", on ? "1" : "0"); } catch (err) {}
      plain.querySelector("small").textContent = on ? "Açık" : "Kapalı";
    }
  });
})();
// Otomatik tema: cihazın açık/koyu ayarını izler.
(() => {
  const sheet = document.getElementById("sheet"), grid = sheet && sheet.querySelector(".grid");
  if (!grid) return;
  const media = matchMedia("(prefers-color-scheme: light)");
  const a = document.createElement("a");
  a.href = "#"; a.setAttribute("data-auto-theme", "");
  const auto = () => { try { return !localStorage.getItem("theme"); } catch (e) { return true; } };
  const label = () => a.innerHTML = `<b>Otomatik tema</b><small>${auto() ? "Açık (cihazı izler)" : "Kapalı"}</small>`;
  label();
  grid.append(a);
  a.onclick = e => {
    e.preventDefault();
    try { localStorage.removeItem("theme"); } catch (err) {}
    document.documentElement.dataset.theme = media.matches ? "light" : "dark";
    label();
    toast("Tema cihazı izliyor");
  };
  media.addEventListener("change", () => { if (auto()) document.documentElement.dataset.theme = media.matches ? "light" : "dark"; });
})();

// Daha sayfasını aşağı çekerek kapat
(() => {
  const sheet = document.getElementById("sheet"); if (!sheet) return;
  const panel = sheet.querySelector(".panel"); let y0 = null;
  panel.addEventListener("touchstart", e => { y0 = panel.scrollTop <= 0 ? e.touches[0].clientY : null; }, { passive: true });
  panel.addEventListener("touchend", e => {
    if (y0 !== null && e.changedTouches[0].clientY - y0 > 90) sheet.querySelector(".back").click();
    y0 = null;
  }, { passive: true });
})();
// Yeni 5 özellik: yazdır, alıntıyı kopyala, aynı dönemden sistemler, yedekle/geri yükle, birim çevirici.
(() => {
  const fav = document.querySelector("main [data-fav]");
  const sys = fav && typeof DB !== "undefined" && DB.systems.find(s => s.id === fav.dataset.fav);
  const actions = fav && fav.closest(".actions");
  if (sys && actions) {
    const cite = document.createElement("button");
    cite.type = "button"; cite.textContent = "Alıntıyı kopyala";
    cite.onclick = async () => {
      const text = `${sys.name}. MilTech Encyclopedia. ${location.href} (Erişim: ${new Date().toLocaleDateString("tr-TR")}).${sys.sources.length ? " Kaynak: " + sys.sources[0] : ""}`;
      try { await navigator.clipboard.writeText(text); toast("Alıntı panoya kopyalandı"); } catch (e) { toast("Kopyalanamadı"); }
    };
    actions.append(cite);
  }
  if (sys && sys.year) {
    const peers = DB.systems.filter(s => s.id !== sys.id && s.category === sys.category && s.year && Math.abs(s.year - sys.year) <= 5)
      .sort((a, b) => Math.abs(a.year - sys.year) - Math.abs(b.year - sys.year)).slice(0, 8);
    const anchor = document.querySelector(".complain") || document.querySelector("main > h2:last-of-type");
    if (peers.length && anchor) {
      const box = document.createElement("section");
      box.className = "era";
      box.innerHTML = `<h2>Aynı dönemden (${sys.year} ± 5)</h2><div class="chips">${peers.map(s => `<a href="/sistem-${s.id}">${s.name.replace(/[<>&"]/g, "")} <small>${s.year}</small></a>`).join("")}</div>`;
      anchor.before(box);
    }
  }
})();
// Birim çevirici (Daha sayfası) ve yedekle / geri yükle.
(() => {
  const sheet = document.getElementById("sheet"), grid = sheet && sheet.querySelector(".grid");
  if (!grid) return;
  const num = t => Number(t.replace(/\./g, "").replace(",", "."));
  const fmt = n => (n >= 100 ? Math.round(n) : Math.round(n * 10) / 10).toLocaleString("tr-TR");
  const UNITS = { km: ["mil", 0.621371], "km/s": ["mph", 0.621371], m: ["ft", 3.28084], mm: ["inç", 0.0393701], kg: ["lb", 2.20462], t: ["ton (US)", 1.10231] };
  const re = /(\d{1,3}(?:\.\d{3})*(?:,\d+)?|\d+(?:,\d+)?)\s?(km\/s|km|mm|kg|m|t)(?![\p{L}\d\/²³])/gu;
  const cells = () => [...document.querySelectorAll(".info dd, .specs dd, main .spec dd")];
  let imp = false; try { imp = localStorage.getItem("imp") === "1"; } catch (e) {}
  const apply = () => cells().forEach(d => {
    if (d.dataset.o === undefined) d.dataset.o = d.textContent;
    d.textContent = imp ? d.dataset.o.replace(re, (m, n, u) => { const x = num(n); if (!isFinite(x)) return m; const [nu, k] = UNITS[u]; return `${fmt(x * k)} ${nu} (${m})`; }) : d.dataset.o;
  });
  const unit = document.createElement("a");
  unit.href = "#"; unit.setAttribute("data-unit", "");
  const label = () => unit.innerHTML = `<b>Birimler</b><small>${imp ? "İngiliz (mil, lb)" : "Metrik (km, kg)"}</small>`;
  label(); apply();
  const backup = document.createElement("a");
  backup.href = "#"; backup.setAttribute("data-backup", ""); backup.innerHTML = "<b>Yedekle</b><small>Favori ve notları kopyala</small>";
  const restore = document.createElement("a");
  restore.href = "#"; restore.setAttribute("data-restore", ""); restore.innerHTML = "<b>Geri yükle</b><small>Yedek kodunu yapıştır</small>";
  grid.append(unit, backup, restore);
  const keys = () => { const out = []; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^(fav|favs|cmp|seen|recent|ts|plain|imp)$|^note:/.test(k)) out.push(k); } } catch (e) {} return out; };
  grid.addEventListener("click", async e => {
    if (e.target.closest("[data-unit]")) {
      e.preventDefault(); imp = !imp;
      try { localStorage.setItem("imp", imp ? "1" : "0"); } catch (err) {}
      label(); apply(); toast(imp ? "İngiliz birimleri açık" : "Metrik birimler açık");
    } else if (e.target.closest("[data-backup]")) {
      e.preventDefault();
      const data = {}; keys().forEach(k => data[k] = localStorage.getItem(k));
      const code = "MTE1:" + btoa(unescape(encodeURIComponent(JSON.stringify(data))));
      try { await navigator.clipboard.writeText(code); toast("Yedek kodu kopyalandı (" + keys().length + " kayıt)"); } catch (err) { prompt("Yedek kodunu kopyala", code); }
    } else if (e.target.closest("[data-restore]")) {
      e.preventDefault();
      const code = prompt("Yedek kodunu yapıştır");
      if (!code) return;
      try {
        const data = JSON.parse(decodeURIComponent(escape(atob(code.trim().replace(/^MTE1:/, "")))));
        let n = 0; Object.entries(data).forEach(([k, v]) => { if (/^(fav|favs|cmp|seen|recent|ts|plain|imp)$|^note:/.test(k) && typeof v === "string") { localStorage.setItem(k, v); n++; } });
        toast(n + " kayıt geri yüklendi"); setTimeout(() => location.reload(), 900);
      } catch (err) { toast("Yedek kodu geçersiz"); }
    }
  });
})();
// Üyelik eşitlemesi: giriş yapılmışsa favoriler, notlar ve ayarlar hesapla eşitlenir; giriş yoksa hiçbir şey gönderilmez.
const Account = (() => {
  const SYNC = /^(fav|cmp|seen|recent|saved|qhist|rows|ts|plain|imp|theme)$|^note:/, LISTS = /^(fav|cmp|seen|recent|saved|qhist)$/;
  const acc = { user: null, ready: null, listeners: [] };
  const ls = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} }, del: k => { try { localStorage.removeItem(k); } catch (e) {} } };
  let applying = false, timer = 0;
  const keys = () => { const out = []; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (SYNC.test(k)) out.push(k); } } catch (e) {} return out; };
  const snapshot = () => Object.fromEntries(keys().map(k => [k, ls.get(k)]));
  const api = (path, method = "GET", body) => fetch("/api/account/" + path, { method, headers: body ? { "content-type": "application/json" } : {}, body: body ? JSON.stringify(body) : undefined, credentials: "same-origin" }).then(async r => ({ ok: r.ok, status: r.status, data: await r.json().catch(() => ({})) })).catch(() => ({ ok: false, status: 0, data: { error: "Bağlantı kurulamadı." } }));
  const quiet = fn => { applying = true; try { fn(); } finally { applying = false; } };
  const push = async () => {
    if (!acc.user) return null;
    const r = await api("data", "PUT", { data: snapshot() });
    if (r.ok) { ls.set("syncAt", String(r.data.updated)); ls.del("syncDirty"); acc.at = r.data.updated; acc.listeners.forEach(f => f()); }
    return r;
  };
  const schedule = () => { if (applying || !acc.user) return; ls.set("syncDirty", "1"); clearTimeout(timer); timer = setTimeout(push, 1500); };
  const setItem = Storage.prototype.setItem, removeItem = Storage.prototype.removeItem;
  Storage.prototype.setItem = function (k, v) { setItem.call(this, k, v); if (this === localStorage && SYNC.test(k)) schedule(); };
  Storage.prototype.removeItem = function (k) { removeItem.call(this, k); if (this === localStorage && SYNC.test(k)) schedule(); };
  const mergeIn = server => quiet(() => {
    const local = snapshot();
    for (const k of new Set([...Object.keys(server), ...Object.keys(local)])) {
      if (LISTS.test(k)) {
        let a = [], b = [];
        try { a = JSON.parse(server[k] || "[]"); b = JSON.parse(local[k] || "[]"); } catch (e) {}
        ls.set(k, JSON.stringify([...new Set([...a, ...b])].slice(0, k === "cmp" ? 3 : 500)));
      } else if (server[k] !== undefined) ls.set(k, server[k]);
    }
  });
  const replaceWith = server => quiet(() => { keys().forEach(k => { if (!(k in server)) ls.del(k); }); Object.entries(server).forEach(([k, v]) => SYNC.test(k) && ls.set(k, v)); });
  const reconcile = async me => {
    acc.user = me.user; acc.at = me.updated;
    const last = Number(ls.get("syncAt") || 0);
    if (!last) { mergeIn(me.data); await push(); }
    else if (me.updated > last) { replaceWith(me.data); ls.set("syncAt", String(me.updated)); }
    else if (ls.get("syncDirty")) await push();
  };
  acc.refresh = async () => { const r = await api("me"); if (r.ok && r.data.user) await reconcile(r.data); else { acc.user = null; } acc.listeners.forEach(f => f()); return acc.user; };
  acc.login = async (mode, user, pass) => { const r = await api(mode, "POST", { user, pass }); if (r.ok) { ls.del("syncAt"); await acc.refresh(); } return r; };
  acc.logout = async () => { await api("logout", "POST", {}); acc.user = null; ls.del("syncAt"); ls.del("syncDirty"); acc.listeners.forEach(f => f()); };
  acc.push = push; acc.api = api;
  acc.ready = acc.refresh();
  return acc;
})();
// Yeni arayüz kabuğu: her sayfada komut paleti (arama, kısayollar, son bakılanlar, kayıtlı aramalar) ve seçerek karşılaştırma.
(() => {
  if (typeof DB === "undefined" || /^\/admin/.test(location.pathname)) return;
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const norm = t => String(t).toLocaleLowerCase("tr").replace(/ı/g, "i").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || d); } catch (e) { return JSON.parse(d); } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const index = DB.systems.map(s => ({ s, t: norm(`${s.name} ${s.country} ${s.maker || ""} ${s.role || ""}`) }));
  const pal = document.createElement("div");
  pal.id = "pal"; pal.hidden = true;
  pal.innerHTML = `<div class="pbox" role="dialog" aria-label="Ara"><div class="prow"><input type="search" placeholder="${DB.systems.length} sistemde ara" autocomplete="off" aria-label="Ara"><button type="button" data-close aria-label="Kapat">Kapat</button></div><div class="pbody"></div></div>`;
  document.body.append(pal);
  const input = pal.querySelector("input"), body = pal.querySelector(".pbody");
  const row = s => `<a class="pr" href="/sistem-${s.id}">${s.img ? `<img src="${esc(s.img)}" alt="" loading="lazy">` : "<i></i>"}<span><b>${esc(s.name)}</b><small>${esc([s.country, s.year, s.role].filter(Boolean).join(", "))}</small></span></a>`;
  const render = () => {
    const q = input.value.trim();
    if (!q) {
      const recent = (typeof getRecent === "function" ? getRecent() : []).map(id => DB.systems.find(s => s.id === id)).filter(Boolean).slice(0, 4);
      const saved = load("saved", "[]"), hist = load("qhist", "[]").slice(0, 6);
      body.innerHTML = `<div class="pq"><a href="/#/kategoriler">Kategoriler</a><a href="/#/ulkeler">Ülkeler</a><a href="/#/karsilastir">Karşılaştır</a><a href="/#/favoriler">Favoriler</a><a href="/#/zaman">Zaman çizelgesi</a><a href="#" data-random>Rastgele</a></div>`
        + (saved.length ? `<h4>Kayıtlı aramalar</h4><div class="pq">${saved.map(x => `<a href="/#/ara/${encodeURIComponent(x)}">${esc(x)}</a>`).join("")}</div>` : "")
        + (hist.length ? `<h4>Son aramalar</h4><div class="pq">${hist.map(x => `<a href="/#/ara/${encodeURIComponent(x)}">${esc(x)}</a>`).join("")}</div>` : "")
        + (recent.length ? `<h4>Son baktıkların</h4>${recent.map(row).join("")}` : "");
      return;
    }
    const nq = norm(q), hits = index.filter(x => x.t.includes(nq));
    const starts = hits.filter(x => norm(x.s.name).startsWith(nq)).concat(hits.filter(x => !norm(x.s.name).startsWith(nq)));
    const isSaved = load("saved", "[]").includes(q);
    body.innerHTML = `<p class="pmeta">${hits.length} sonuç <button type="button" data-save>${isSaved ? "Kayıtlı" : "Aramayı kaydet"}</button> <a href="/#/ara/${encodeURIComponent(q)}">Tümünü gör</a></p>` + starts.slice(0, 8).map(x => row(x.s)).join("");
  };
  const open = () => { pal.hidden = false; document.body.classList.add("noscroll"); input.value = ""; render(); setTimeout(() => input.focus(), 30); };
  const close = () => { pal.hidden = true; document.body.classList.remove("noscroll"); };
  input.oninput = render;
  input.onkeydown = e => {
    if (e.key === "Enter") {
      const q = input.value.trim(); if (!q) return;
      const h = load("qhist", "[]").filter(x => x !== q); h.unshift(q); save("qhist", h.slice(0, 8));
      location.href = "/#/ara/" + encodeURIComponent(q);
      close(); if (location.pathname === "/") location.reload();
    }
  };
  pal.addEventListener("click", e => {
    if (e.target === pal || e.target.closest("[data-close]")) return close();
    if (e.target.closest("[data-random]")) { e.preventDefault(); const l = DB.systems.filter(s => s.img); location.href = "/sistem-" + l[Math.floor(Math.random() * l.length)].id; return; }
    if (e.target.closest("[data-save]")) {
      const q = input.value.trim(), list = load("saved", "[]");
      const next = list.includes(q) ? list.filter(x => x !== q) : [q, ...list].slice(0, 12);
      save("saved", next); toast(next.includes(q) ? "Arama kaydedildi" : "Kayıt kaldırıldı"); render(); return;
    }
    const a = e.target.closest("a[href^='/#/']"); if (a) { close(); if (location.pathname === "/") { e.preventDefault(); location.hash = a.getAttribute("href").slice(2); } }
  });
  // Üst çubuk: rastgele sistem ve favoriler (arama alt menüdeki ortadaki düğmeyle açılır).
  const top = document.querySelector("header.top"), theme = top && top.querySelector("[data-theme-toggle]");
  if (top && theme) {
    const mk = (attr, label, path) => { const b = document.createElement("button"); b.type = "button"; b.setAttribute(attr, ""); b.setAttribute("aria-label", label); b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`; return b; };
    const dice = mk("data-top-random", "Rastgele sistem", '<rect x="4" y="4" width="16" height="16" rx="4"/><circle cx="9" cy="9" r="1" fill="currentColor"/><circle cx="15" cy="15" r="1" fill="currentColor"/><circle cx="15" cy="9" r="1" fill="currentColor"/><circle cx="9" cy="15" r="1" fill="currentColor"/>');
    const star = mk("data-top-fav", "Favoriler", '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9 6.8 19.7l1-5.9L3.5 9.7l5.9-.8z"/>');
    const wrap = document.createElement("div");
    wrap.className = "topbtns"; wrap.append(dice, star); theme.before(wrap);
    wrap.addEventListener("click", e => {
      if (e.target.closest("[data-top-random]")) { const l = DB.systems.filter(s => s.img); location.href = "/sistem-" + l[Math.floor(Math.random() * l.length)].id; }
      else if (e.target.closest("[data-top-fav]")) { location.href = "/#/favoriler"; if (location.pathname === "/") location.hash = "#/favoriler"; }
    });
  }
  // Alt menüdeki ortadaki Ara düğmesi komut paletini açar.
  document.querySelectorAll("nav.tabs a").forEach(a => { if (/#\/ara$/.test(a.getAttribute("href") || "")) a.setAttribute("data-open-pal", ""); });
  document.addEventListener("click", e => { if (e.target.closest("[data-open-pal]")) { e.preventDefault(); open(); } });
  document.addEventListener("keydown", e => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); pal.hidden ? open() : close(); }
    else if (e.key === "Escape" && !pal.hidden) close();
    else if (e.key === "/" && pal.hidden && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); open(); }
  }, true);
  // Seçerek karşılaştırma: Daha menüsünden açılır, kartlara dokununca sepete ekler.
  const sheetGrid = document.querySelector("#sheet .grid");
  let pick = false;
  const bar = document.createElement("a");
  bar.id = "pickbar"; bar.hidden = true; bar.href = "/#/karsilastir";
  document.body.append(bar);
  const basket = () => load("cmp", "[]");
  const mark = () => {
    const ids = basket();
    document.querySelectorAll("a.card[href]").forEach(c => c.classList.toggle("picked", pick && ids.includes(c.getAttribute("href").replace(/^\/sistem-/, ""))));
    bar.hidden = !pick; bar.textContent = ids.length >= 2 ? `Karşılaştır (${ids.length})` : `Karşılaştırmak için ${2 - ids.length} sistem daha seç`;
  };
  if (sheetGrid) {
    const t = document.createElement("a");
    t.href = "#"; t.setAttribute("data-pick", ""); t.innerHTML = "<b>Seçerek karşılaştır</b><small>Kartlara dokunarak seç</small>";
    sheetGrid.append(t);
    const acct = document.createElement("a");
    acct.href = "/#/hesap"; acct.innerHTML = "<b>Hesap</b><small>Giriş yap, cihazları eşitle</small>";
    sheetGrid.prepend(acct);
    Account.ready.then(() => { if (Account.user) acct.querySelector("small").textContent = Account.user + " (eşitleniyor)"; });
    document.addEventListener("click", e => {
      const tg = e.target.closest("[data-pick]");
      if (tg) { e.preventDefault(); pick = !pick; document.body.classList.toggle("pick", pick); tg.querySelector("small").textContent = pick ? "Açık: kartlara dokun" : "Kartlara dokunarak seç"; const bk = document.querySelector("#sheet .back"); if (bk) bk.click(); mark(); return; }
      const c = pick && e.target.closest("a.card[href]");
      if (c) {
        e.preventDefault(); e.stopPropagation();
        const id = c.getAttribute("href").replace(/^\/sistem-/, ""), list = basket();
        save("cmp", (list.includes(id) ? list.filter(x => x !== id) : [...list, id]).slice(-3)); mark();
      }
    }, true);
    new MutationObserver(mark).observe(document.querySelector("main") || document.body, { childList: true, subtree: true });
  }
})();
