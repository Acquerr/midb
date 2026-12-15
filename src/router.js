const routes = { "": "home", kategoriler: "categories", ara: "search", karsilastir: "compare", ulkeler: "countries", favoriler: "favorites", zaman: "timeline", ureticiler: "makers", istatistik: "stats", akis: "feed" };
let shown = location.hash.split("/")[1] || "";
function render() {
  const [, page = "", param] = location.hash.split("/");
  const app = document.getElementById("app");
  let value = param;
  try { value = param && decodeURIComponent(param); } catch (e) {}
  // Sekme sırasına göre yön: sağdaki sekmeye giderken içerik sola, soldakine giderken sağa kayar.
  const order = Object.keys(routes), side = Math.sign(order.indexOf(page) - order.indexOf(shown)) || 1;
  const draw = () => {
    Views[routes[page] || "home"](app, value);
    window.scrollTo(0, 0);
    shown = page;
    app.style.setProperty("--side", side);
    app.classList.remove("leave", "enter");
    void app.offsetWidth;
    if (animate) app.classList.add("enter");
  };
  const animate = app.childElementCount && !matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (animate) { app.classList.add("leave"); app.style.setProperty("--side", side); setTimeout(draw, 160); }
  else draw();
  document.querySelectorAll(".tabs a").forEach(a => a.classList.toggle("on", a.getAttribute("href") === "/#/" + page));
  document.body.classList.toggle("home", !page);
}
window.addEventListener("hashchange", render);
render();

// Sayfa açık kalırsa gece 12'den sonra ana sayfa yenilenir.
const today = () => Math.floor((Date.now() + 3 * 3600e3) / 864e5);
let shownDay = today();
document.addEventListener("visibilitychange", () => {
  if (document.hidden || today() === shownDay) return;
  shownDay = today();
  if (document.body.classList.contains("home")) location.reload();
});
