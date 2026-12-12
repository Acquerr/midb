// Görseller yalnızca özgür lisanslı kaynaklardan gelir:
// 1) Wikipedia makalesinin özgür görseli, 2) yoksa Wikimedia Commons'ta adı eşleşen dosya.
const WP = "https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*";
const COMMONS = "https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*";
const thumbs = {}; // anahtar -> { src, page, by, license } veya null
try { Object.assign(thumbs, JSON.parse(localStorage.getItem("img2") || "{}")); } catch (e) {}
const saveThumbs = () => { try { localStorage.setItem("img2", JSON.stringify(thumbs)); } catch (e) {} };

const words = t => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/ı/g, "i").split(/[^a-z0-9]+/).filter(Boolean);
// Yanlış fotoğraf riskini azaltmak için dosya adında model adının tamamı geçmeli.
function sameModel(fileTitle, query) {
  const file = words(fileTitle.replace(/^File:|\.[a-z]+$/gi, "")), want = words(query);
  if (want.join("").length < 3) return false;
  return want.every(w => file.includes(w)) || (want.join("").length >= 5 && file.join("").includes(want.join("")));
}
const plain = html => new DOMParser().parseFromString(html || "", "text/html").body.textContent.trim();

async function commonsImage(query) {
  const res = await fetch(COMMONS + "&generator=search&gsrnamespace=6&gsrlimit=8&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=960&gsrsearch=" + encodeURIComponent("filetype:bitmap " + query));
  const pages = Object.values(((await res.json()).query || {}).pages || {}).sort((a, b) => a.index - b.index);
  const hit = pages.find(p => p.imageinfo && sameModel(p.title, query) && !/logo|patch|insignia|emblem|badge|map|diagram|drawing/i.test(p.title));
  if (!hit) return null;
  const info = hit.imageinfo[0], meta = info.extmetadata || {};
  return { src: info.thumburl, page: info.descriptionurl, by: plain((meta.Artist || {}).value).slice(0, 80), license: (meta.LicenseShortName || {}).value || "" };
}

async function articleImages(titles) {
  const res = await fetch(WP + "&redirects=1&prop=pageimages&piprop=thumbnail|name&pilicense=free&pithumbsize=960&pilimit=50&titles=" + encodeURIComponent(titles.join("|")));
  const q = (await res.json()).query || {};
  const moved = (list, t) => ((list || []).find(x => x.from === t) || { to: t }).to;
  return titles.map(t => {
    const final = moved(q.redirects, moved(q.normalized, t));
    const p = Object.values(q.pages || {}).find(p => p.title === final);
    if (!p || !p.thumbnail) return null;
    return { src: p.thumbnail.source, page: "https://commons.wikimedia.org/wiki/File:" + encodeURIComponent(p.pageimage || ""), by: "", license: "" };
  });
}

function paint(el) {
  const item = thumbs[el.dataset.key];
  if (item === null) { el.classList.add("none"); return; }
  if (!item || el.firstChild) return;
  const img = new Image();
  img.loading = "lazy";
  img.alt = "";
  img.onload = () => el.classList.add("ok");
  img.onerror = () => { img.remove(); el.classList.add("none"); };
  img.src = item.src;
  el.appendChild(img);
}

// Ekrana yaklaşan kartlar toplanıp birlikte sorgulanır.
let queue = new Set(), timer;
async function flush() {
  const els = [...queue]; queue = new Set();
  const need = new Map(els.filter(el => !(el.dataset.key in thumbs)).map(el => [el.dataset.key, el.dataset]));
  const all = [...need.values()];
  const withWiki = all.filter(d => d.wiki);
  try {
    for (let i = 0; i < withWiki.length; i += 50) {
      const part = withWiki.slice(i, i + 50);
      (await articleImages(part.map(d => d.wiki))).forEach((img, k) => { if (img) thumbs[part[k].key] = img; });
      els.forEach(paint);
    }
    // Kalanlar Commons'ta aranır (aynı anda en fazla 4 istek).
    const rest = all.filter(d => !thumbs[d.key]);
    for (let i = 0; i < rest.length; i += 4) {
      await Promise.all(rest.slice(i, i + 4).map(async d => {
        try { thumbs[d.key] = await commonsImage(d.q); } catch (e) {}
      }));
      els.forEach(paint);
    }
    saveThumbs();
  } catch (e) { /* çevrimdışı */ }
  els.forEach(paint);
}
const seen = new IntersectionObserver(entries => entries.forEach(e => {
  if (!e.isIntersecting) return;
  seen.unobserve(e.target);
  queue.add(e.target);
  clearTimeout(timer);
  timer = setTimeout(flush, 120);
}), { rootMargin: "300px" });
const watch = () => document.querySelectorAll(".ph[data-key]:not([data-seen])").forEach(el => { el.dataset.seen = 1; seen.observe(el); });
new MutationObserver(watch).observe(document.querySelector("main"), { childList: true, subtree: true });
watch();

// Sistem sayfasındaki büyük görsel ve kaynak bilgisi.
async function loadImage(system, el) {
  try {
    let item = thumbs[system.key];
    if (!item && system.wiki) item = (await articleImages([system.wiki]))[0];
    if (!item) item = await commonsImage(system.q);
    thumbs[system.key] = item; saveThumbs();
    if (!item || !el.isConnected) return;
    const credit = [item.by, item.license].filter(Boolean).join(", ");
    el.innerHTML = `<img src="${U.esc(item.src)}" alt="${U.esc(system.name)}"><figcaption>Görsel: Wikimedia Commons${credit ? " (" + U.esc(credit) + ")" : ""}. <a href="${U.esc(item.page)}" target="_blank" rel="noopener">Yazar ve lisans</a></figcaption>`;
  } catch (e) { /* çevrimdışı */ }
}
