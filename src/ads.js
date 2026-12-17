// Reklam: data/ads.json içinde "client" (ca-pub-…) doluysa çalışır; boşsa hiçbir şey yüklenmez.
// Reklam betiği yalnızca ziyaretçi çerez bildirimini yanıtladıktan sonra yüklenir.
(() => {
  const cfg = window.ADS;
  if (!cfg || !cfg.client || /^\/admin/.test(location.pathname)) return;
  let choice = null; try { choice = localStorage.getItem("adc"); } catch (e) {}
  const slots = () => {
    const targets = [...document.querySelectorAll(".info")];
    const foot = document.querySelector("footer");
    if (foot) targets.push(foot);
    targets.slice(0, 2).forEach(t => {
      if (t.nextElementSibling && t.nextElementSibling.classList.contains("ad")) return;
      const box = document.createElement("div");
      box.className = "ad";
      box.innerHTML = `<small>Reklam</small><ins class="adsbygoogle" style="display:block" data-ad-client="${cfg.client}" ${cfg.slot ? `data-ad-slot="${cfg.slot}"` : ""} data-ad-format="auto" data-full-width-responsive="true"></ins>`;
      t.after(box);
    });
  };
  const start = personalized => {
    window.adsbygoogle = window.adsbygoogle || [];
    if (!personalized) window.adsbygoogle.requestNonPersonalizedAds = 1;
    const s = document.createElement("script");
    s.async = true; s.crossOrigin = "anonymous";
    s.src = "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=" + cfg.client;
    document.head.append(s);
    slots();
    document.querySelectorAll(".adsbygoogle").forEach(() => { try { window.adsbygoogle.push({}); } catch (e) {} });
  };
  if (choice) return start(choice === "1");
  const bar = document.createElement("div");
  bar.id = "consent";
  bar.innerHTML = '<p>Sitede reklam gösterilir. Kişiselleştirilmiş reklamlar için çerez kullanılmasına izin verir misin? <a href="/gizlilik">Ayrıntı</a></p><div><button type="button" data-c="1">İzin ver</button><button type="button" data-c="0">Sadece genel reklam</button></div>';
  bar.onclick = e => {
    const b = e.target.closest("[data-c]"); if (!b) return;
    try { localStorage.setItem("adc", b.dataset.c); } catch (err) {}
    bar.remove(); start(b.dataset.c === "1");
  };
  document.body.append(bar);
})();
