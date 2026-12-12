Views.quiz = app => {
  const shuffle = a => a.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
  const questions = shuffle(DB.systems).slice(0, 10);
  let i = 0, score = 0;
  const show = () => {
    if (i === questions.length) {
      app.innerHTML = `<h1>Sonuç</h1><div class="stat"><b>${score} / ${questions.length}</b><span>doğru cevap</span></div><p><button id="again">Tekrar oyna</button></p>`;
      app.querySelector("#again").onclick = () => Views.quiz(app);
      return;
    }
    const s = questions[i];
    const options = shuffle([s.country, ...shuffle(U.countries().filter(c => c !== s.country)).slice(0, 3)]);
    app.innerHTML = `<h1>Bilgi Testi</h1><p>Soru ${i + 1} / ${questions.length}</p>
      <div class="box"><b>${U.esc(s.name)}</b> hangi ülkenin (veya ortaklığın) ürünü?</div>
      <div class="grid" style="margin-top:10px">${options.map(o => `<button data-answer="${U.esc(o)}">${U.esc(o)}</button>`).join("")}</div>
      <p id="result" style="margin-top:12px"></p>`;
    app.querySelectorAll("[data-answer]").forEach(b => b.onclick = () => {
      const right = b.dataset.answer === s.country;
      if (right) score++;
      app.querySelectorAll("[data-answer]").forEach(x => x.disabled = true);
      app.querySelector("#result").innerHTML = `${right ? "Doğru!" : "Yanlış. Cevap: " + U.esc(s.country)} <button id="next">Devam</button>`;
      app.querySelector("#next").onclick = () => { i++; show(); };
    });
  };
  show();
};
