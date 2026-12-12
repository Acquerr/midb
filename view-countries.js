Views.countries = (app, name) => {
  if (!name) {
    app.innerHTML = `<h1>Ülkeler</h1><div class="box">${U.bars()}</div>`;
    return;
  }
  app.innerHTML = `<a href="#/ulkeler">← Ülkeler</a><h1>${U.esc(name)}</h1>
    <h2>Ürettiği sistemler</h2>${U.cards(DB.systems.filter(s => s.country === name))}
    <h2>Kullandığı sistemler (kayıtlı olanlar)</h2>${U.cards(DB.systems.filter(s => s.users.includes(name)))}`;
};
