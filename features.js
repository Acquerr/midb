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
document.addEventListener("click", async e => {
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
