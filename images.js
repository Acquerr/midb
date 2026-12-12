// Görseli Wikipedia'nın ücretsiz özet API'sinden çeker; gelmezse alan gizli kalır.
async function loadImage(system, el) {
  try {
    const res = await fetch("https://en.wikipedia.org/api/rest_v1/page/summary/" + encodeURIComponent(system.wiki));
    if (!res.ok) return;
    const data = await res.json();
    if (!data.thumbnail || !el.isConnected) return;
    const page = "https://en.wikipedia.org/wiki/" + encodeURIComponent(system.wiki);
    el.innerHTML = `<img src="${U.esc(data.thumbnail.source)}" alt="${U.esc(system.name)}"><figcaption>Görsel: Wikipedia / Wikimedia Commons. <a href="${page}" target="_blank" rel="noopener">Yazar ve lisans bilgisi</a></figcaption>`;
  } catch (e) { /* çevrimdışı */ }
}
