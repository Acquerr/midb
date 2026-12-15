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
    <a href="#" data-theme-toggle><b>Tema</b><small>Açık / koyu</small></a></div></div>`;
  document.body.append(sheet);
  const close = () => { sheet.classList.remove("open"); more.classList.remove("on"); setTimeout(() => { if (!sheet.classList.contains("open")) sheet.hidden = true; }, 250); };
  const open = () => { sheet.hidden = false; void sheet.offsetWidth; sheet.classList.add("open"); more.classList.add("on"); };
  more.onclick = e => { e.preventDefault(); sheet.classList.contains("open") ? close() : open(); };
  sheet.querySelector(".back").onclick = close;
  sheet.addEventListener("click", e => {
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
