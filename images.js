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
