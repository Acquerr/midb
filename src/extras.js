// Maddeden ek bölümler: tarihçe, versiyonlar ve özgür lisanslı fotoğraflar.
const HISTORY = /^(history|development|design and development|background|tarihçe|tarihi|geliştirme|tasarım ve geliştirme|geliştirilmesi)$/i;
const VARIANTS = /^(variants|versions|varyantlar|versiyonlar|modeller|türevleri)$/i;

// Başlığı eşleşen ilk bölümün paragraf ya da satırları (bir sonraki ana başlığa kadar).
function section(doc, title, selector, limit) {
  const found = [];
  let inside = 0;
  for (const node of doc.querySelectorAll("h2, h3, h4, " + selector)) {
    if (node.closest(".navbox, .infobox, .reflist, .references, .toc, .sidebar, figure, table")) continue;
    if (/^H\d$/.test(node.tagName)) {
      const depth = Number(node.tagName[1]);
      if (inside && depth <= inside) break;
      if (!inside && title.test(node.textContent.replace(/\[.*?\]/g, "").trim())) inside = depth;
    } else if (inside) {
      const text = clean(node);
      if (text.length > (node.tagName === "P" ? 60 : 3) && !found.includes(text)) found.push(text.length > 700 ? text.slice(0, 700) + "…" : text);
      if (found.length === limit) break;
    }
  }
  return found;
}
// En yakın dolu sürüm: önce Türkçe madde, yoksa İngilizce.
function extraSections(doc, trDoc) {
  const block = (name, title, selector, limit, html) => {
    for (const [source, lang] of [[trDoc, "tr"], [doc, "en"]]) {
      const list = source ? section(source, title, selector, limit) : [];
      if (list.length) return `<details><summary>${name}${lang === "en" ? " (İngilizce)" : ""}</summary><div lang="${lang}">${html(list)}</div></details>`;
    }
    return "";
  };
  return block("Tarihçe", HISTORY, "p", 4, list => list.map(t => `<p class="para">${U.esc(t)}</p>`).join("")) +
    block("Versiyonlar", VARIANTS, "li, dt", 25, list => `<ul class="para">${list.map(t => `<li>${U.esc(t)}</li>`).join("")}</ul>`);
}
// Fotoğraf yalnızca dosya adında sistemin kendisi geçiyorsa gösterilir: maddedeki silah, parça
// ve başka araç fotoğrafları elenir. Emin olunamayan fotoğraf gösterilmez.
const OTHER = /flag|logo|emblem|insignia|coat of arms|\bmap\b|portrait|signature|missile|rocket|launcher|ammunition|cartridge|engine|cockpit|diagram|drawing|silhouette|patch|memorial/i;
function namesSystem(file, names) {
  const plain = t => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i").toLowerCase();
  // Harf ve rakam grupları arasında boşluk ya da tire olabilir: "UH-60" = "UH60".
  const pattern = t => new RegExp("(^|[^a-z0-9])" + t.match(/[a-z]+|[0-9]+/g).join("[-\\s_.]*") + (/[0-9]$/.test(t) ? "(?![0-9])" : "(?![a-z])"));
  const target = plain(file.replace(/^File:|\.[a-z]+$/gi, ""));
  return names.some(name => {
    const text = plain(name.replace(/\(.*?\)/g, " "));
    // Model kodu ("t929", "ak-47") varsa o aranır; yoksa adın tamamı.
    const code = text.split(/\s+/).find(w => /^(?=.*[a-z])(?=.*[0-9])[a-z0-9]+([-.][a-z0-9]+)*$/.test(w));
    const wanted = code || text;
    return /[a-z0-9]{2}/.test(wanted) && pattern(wanted.replace(/[^a-z0-9]/g, code ? "" : " ")).test(target);
  });
}
// Yalnızca Wikimedia Commons'taki (özgür lisanslı) fotoğraflar gösterilir.
async function gallery(title, el, name) {
  const data = await wiki("en.wikipedia.org", { action: "query", generator: "images", titles: title, gimlimit: 40, prop: "imageinfo", iiprop: "url|mime|size|extmetadata", iiurlwidth: 500 });
  const photos = Object.values((data.query || {}).pages || {}).filter(p => p.imagerepository === "shared" && p.imageinfo).map(p => ({ name: p.title, ...p.imageinfo[0] }))
    .filter(i => i.mime === "image/jpeg" && i.width >= 600 && !OTHER.test(i.name) && namesSystem(i.name, [name, title])).slice(0, 6);
  if (!photos.length) return;
  const text = html => new DOMParser().parseFromString(html || "", "text/html").body.textContent.trim().slice(0, 60);
  el.innerHTML = `<h2>Fotoğraflar</h2><div class="gallery">${photos.map(i => {
    const meta = i.extmetadata || {}, credit = [text((meta.Artist || {}).value), text((meta.LicenseShortName || {}).value)].filter(Boolean).join(", ");
    return `<figure><a href="${U.esc(i.descriptionurl)}" target="_blank" rel="noopener"><img src="${U.esc(i.thumburl)}" alt="" loading="lazy"></a><figcaption>${U.esc(credit || "Wikimedia Commons")}</figcaption></figure>`;
  }).join("")}</div>`;
}
