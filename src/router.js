const routes = { "": "home", kategoriler: "categories", ara: "search", karsilastir: "compare", ulkeler: "countries", favoriler: "favorites", zaman: "timeline", ureticiler: "makers", istatistik: "stats", akis: "feed" };
function render() {
  const [, page = "", param] = location.hash.split("/");
  const app = document.getElementById("app");
  let value = param;
  try { value = param && decodeURIComponent(param); } catch (e) {}
  const draw = () => {
    Views[routes[page] || "home"](app, value);
    window.scrollTo(0, 0);
  };
  // Sayfa geçişi: destekleyen tarayıcıda yumuşak geçiş, desteklemeyende yalnızca içerik belirir.
  if (document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches && app.childElementCount) document.startViewTransition(draw);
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
