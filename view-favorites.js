Views.favorites = app => {
  const list = getFavorites().map(U.find).filter(Boolean);
  app.innerHTML = `<h1>Favoriler</h1>${list.length ? U.cards(list) : `<p class="box">Henüz favori yok. Bir sistemin sayfasında ☆ düğmesine dokun.</p>`}`;
};
