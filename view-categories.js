Views.categories = (app, id) => {
  if (id) {
    app.innerHTML = `<h1>${U.esc(U.cat(id))}</h1>${U.cards(DB.systems.filter(s => s.category === id))}`;
    return;
  }
  app.innerHTML = `<h1>Kategoriler</h1><div class="grid">${DB.categories.map(([key, name]) =>
    `<a class="card" href="#/kategoriler/${key}"><b>${name}</b><small>${DB.systems.filter(s => s.category === key).length} sistem</small></a>`).join("")}</div>`;
};
