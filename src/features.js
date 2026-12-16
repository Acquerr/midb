// Favoriler (yalnızca bu cihazda saklanır) ve paylaş düğmesi.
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
    <div class="size"><b>Yazı boyutu</b><span><button type="button" data-size="-10" aria-label="Yazıyı küçült">A−</button><button type="button" data-size="10" aria-label="Yazıyı büyüt">A+</button></span></div>
    <div class="tip" id="seen"></div>
    ${matchMedia("(display-mode: standalone)").matches || navigator.standalone ? "" : '<div class="tip">Uygulama gibi kullan: Safari’de Paylaş, sonra Ana Ekrana Ekle.</div>'}
    <div class="tip">Klavye: / ara, r rastgele, t tema.</div></div></div>`;
  document.body.append(sheet);
  const close = () => { sheet.classList.remove("open"); more.classList.remove("on"); setTimeout(() => { if (!sheet.classList.contains("open")) sheet.hidden = true; }, 250); };
  const open = () => { try { const n = JSON.parse(localStorage.getItem("seen") || "[]").length; sheet.querySelector("#seen").textContent = n ? `Şimdiye kadar ${n} sistem inceledin.` : "Henüz bir sistem incelemedin."; } catch (e) {} sheet.hidden = false; void sheet.offsetWidth; sheet.classList.add("open"); more.classList.add("on"); };
  more.onclick = e => { e.preventDefault(); sheet.classList.contains("open") ? close() : open(); };
  sheet.querySelector(".back").onclick = close;
  sheet.addEventListener("click", e => {
    const sz = e.target.closest("[data-size]");
    if (sz) {
      let v = Number(localStorage.getItem("ts") || 100) + Number(sz.dataset.size);
      v = Math.max(80, Math.min(140, v));
      document.documentElement.style.setProperty("--tz", v / 100);
      try { localStorage.setItem("ts", v); } catch (err) {}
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
    try { await navigator.clipboard.writeText(text); copy.textContent = "Kopyalandı"; } catch (e) { copy.textContent = "Kopyalanamadı"; }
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
// Arama kutuları: geçmiş aramalar ve sesle arama
(() => {
  const KEY = "qhist", get = () => { try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (e) { return []; } };
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  const enhance = input => {
    if (input.dataset.x) return;
    input.dataset.x = 1;
    const wrap = document.createElement("div");
    wrap.className = "sw";
    input.before(wrap); wrap.append(input);
    if (Speech) {
      const mic = document.createElement("button");
      mic.type = "button"; mic.className = "mic"; mic.setAttribute("aria-label", "Sesle ara"); mic.textContent = "🎤";
      mic.onclick = () => {
        const r = new Speech(); r.lang = "tr-TR"; r.interimResults = false;
        mic.classList.add("on");
        r.onresult = ev => { input.value = ev.results[0][0].transcript; input.dispatchEvent(new Event("input", { bubbles: true })); };
        r.onend = r.onerror = () => mic.classList.remove("on");
        try { r.start(); } catch (err) { mic.classList.remove("on"); }
      };
      wrap.append(mic);
    }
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
  add.onclick = () => { const list = read(); write(list.includes(id) ? list.filter(x => x !== id) : [...list, id]); label(); badge(); };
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
  let on = false; try { on = localStorage.getItem("rows") === "1"; } catch (e) {}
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
    grid.insertBefore(a, grid.querySelector(".size"));
  }
})();
