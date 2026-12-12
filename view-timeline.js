Views.timeline = app => {
  const dated = DB.systems.filter(s => s.year).sort((a, b) => a.year - b.year);
  const decades = [...new Set(dated.map(s => Math.floor(s.year / 10) * 10))];
  app.innerHTML = `<h1>Zaman Çizelgesi</h1>` + decades.map(d =>
    `<h2>${d} – ${d + 9}</h2>${U.cards(dated.filter(s => Math.floor(s.year / 10) * 10 === d))}`).join("");
};
