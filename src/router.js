const routes = { "": "home", kategoriler: "categories", ara: "search", karsilastir: "compare", ulkeler: "countries", favoriler: "favorites", zaman: "timeline", ureticiler: "makers", istatistik: "stats", akis: "feed" };
function render() {
  const [, page = "", param] = location.hash.split("/");
  const app = document.getElementById("app");
  let value = param;
  try { value = param && decodeURIComponent(param); } catch (e) {}
  Views[routes[page] || "home"](app, value);
  document.querySelectorAll(".tabs a").forEach(a => a.classList.toggle("on", a.getAttribute("href") === "/#/" + page));
  document.body.classList.toggle("home", !page);
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", render);
render();
