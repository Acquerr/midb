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
    const img = document.querySelector(".cover img");
    if (img && y < innerHeight) img.style.transform = `translate3d(0,${y * 0.18}px,0) scale(${1 + y * 0.0003})`;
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
