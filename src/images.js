// Görseli Wikipedia'nın ücretsiz özet API'sinden yüksek çözünürlükte çeker.
function sharpImage(data, width = 960) {
  const thumb = data.thumbnail.source, original = data.originalimage;
  // Özgün dosya zaten küçükse büyütme; özgün dosyayı kullan.
  if (original && original.width <= width) return original.source;
  return thumb.replace(/\/(\d+)px-/, `/${width}px-`);
}
async function loadImage(system, el) {
  try {
    const res = await fetch("https://en.wikipedia.org/api/rest_v1/page/summary/" + encodeURIComponent(system.wiki));
    if (!res.ok) return;
    const data = await res.json();
    if (!data.thumbnail || !el.isConnected) return;
    const page = "https://en.wikipedia.org/wiki/" + encodeURIComponent(system.wiki);
    el.innerHTML = `<img src="${U.esc(sharpImage(data))}" alt="${U.esc(system.name)}"><figcaption>Görsel: Wikipedia / Wikimedia Commons. <a href="${page}" target="_blank" rel="noopener">Yazar ve lisans bilgisi</a></figcaption>`;
    // Büyük boyut yüklenmezse küçük görsele dön.
    el.querySelector("img").onerror = e => { e.target.onerror = null; e.target.src = data.thumbnail.source; };
  } catch (e) { /* çevrimdışı */ }
}

// Kartlardaki küçük görseller: başlıkları toplu sorgular (yalnızca özgür lisanslı görseller).
const thumbs = {}; // başlık -> adres ("" = görsel yok)
function paintThumbs() {
  document.querySelectorAll(".ph[data-wiki]").forEach(el => {
    const src = thumbs[el.dataset.wiki];
    if (!src || el.firstChild) return;
    const img = new Image();
    img.loading = "lazy";
    img.alt = "";
    img.onload = () => el.classList.add("ok");
    img.onerror = () => img.remove();
    img.src = src;
    el.appendChild(img);
  });
}
async function loadThumbs() {
  paintThumbs();
  const titles = [...new Set([...document.querySelectorAll(".ph[data-wiki]")].map(el => el.dataset.wiki))].filter(t => !(t in thumbs));
  titles.forEach(t => thumbs[t] = "");
  for (let i = 0; i < titles.length; i += 50) {
    const part = titles.slice(i, i + 50);
    try {
      const res = await fetch("https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&redirects=1&prop=pageimages&piprop=thumbnail&pithumbsize=500&pilimit=50&titles=" + encodeURIComponent(part.join("|")));
      const q = (await res.json()).query;
      const moved = (list, t) => ((list || []).find(x => x.from === t) || { to: t }).to;
      part.forEach(t => {
        const final = moved(q.redirects, moved(q.normalized, t));
        const found = Object.values(q.pages).find(p => p.title === final);
        if (found && found.thumbnail) thumbs[t] = found.thumbnail.source;
      });
      paintThumbs();
    } catch (e) { part.forEach(t => delete thumbs[t]); /* çevrimdışı */ }
  }
}
// Ekran her yeniden çizildiğinde yeni kartları doldur.
let thumbTimer;
new MutationObserver(() => { clearTimeout(thumbTimer); thumbTimer = setTimeout(loadThumbs, 150); }).observe(document.querySelector("main"), { childList: true, subtree: true });
loadThumbs();
