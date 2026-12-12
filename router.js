const routes = { "": "dashboard", kategoriler: "categories", sistem: "detail", ara: "search", karsilastir: "compare", ulkeler: "countries", hakkinda: "about" };
function render() {
  const [, page = "", param] = location.hash.split("/");
  const app = document.getElementById("app");
  let value = param;
  try { value = param && decodeURIComponent(param); } catch (e) {}
  Views[routes[page] || "dashboard"](app, value);
  document.querySelectorAll("nav a").forEach(a => a.classList.toggle("on", a.getAttribute("href") === "#/" + page));
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", render);
render();
