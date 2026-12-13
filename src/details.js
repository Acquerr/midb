// Sistem sayfasını Wikipedia ve Wikidata bilgileriyle zenginleştirir.
const LABELS = { "type": "Tür", "place of origin": "Menşe", "in service": "Hizmet süresi", "used by": "Kullananlar", "wars": "Kullanıldığı savaşlar", "designer": "Tasarımcı", "designed": "Tasarım yılı", "manufacturer": "Üretici", "produced": "Üretim yılları", "no. built": "Üretilen adet", "number built": "Üretilen adet", "variants": "Versiyonlar", "mass": "Ağırlık", "weight": "Ağırlık", "length": "Uzunluk", "barrel length": "Namlu uzunluğu", "width": "Genişlik", "height": "Yükseklik", "crew": "Mürettebat", "passengers": "Yolcu", "capacity": "Kapasite", "caliber": "Kalibre", "cartridge": "Fişek", "action": "Çalışma sistemi", "rate of fire": "Atış hızı", "muzzle velocity": "Namlu çıkış hızı", "effective firing range": "Etkili menzil", "maximum firing range": "Azami menzil", "feed system": "Besleme", "sights": "Nişangâh", "armor": "Zırh", "armour": "Zırh", "main armament": "Ana silah", "secondary armament": "Yardımcı silah", "armament": "Silahlar", "engine": "Motor", "powerplant": "Motor", "power/weight": "Güç/ağırlık", "suspension": "Süspansiyon", "operational range": "Menzil", "range": "Menzil", "maximum speed": "Azami hız", "cruise speed": "Seyir hızı", "speed": "Hız", "combat range": "Muharebe menzili", "ferry range": "İntikal menzili", "endurance": "Havada/denizde kalış", "service ceiling": "Servis tavanı", "rate of climb": "Tırmanma hızı", "wingspan": "Kanat açıklığı", "wing area": "Kanat alanı", "empty weight": "Boş ağırlık", "gross weight": "Toplam ağırlık", "max takeoff weight": "Azami kalkış ağırlığı", "main rotor diameter": "Ana rotor çapı", "role": "Görev", "national origin": "Menşe ülke", "first flight": "İlk uçuş", "introduction": "Hizmete giriş", "introduced": "Hizmete giriş", "status": "Durum", "primary user": "Ana kullanıcı", "primary users": "Ana kullanıcılar", "builders": "Tersane", "operators": "Kullananlar", "built": "Yapım yılları", "in commission": "Hizmet yılları", "completed": "Tamamlanan", "active": "Aktif", "displacement": "Deplasman", "beam": "Genişlik", "draught": "Su çekimi", "draft": "Su çekimi", "propulsion": "Tahrik", "complement": "Mürettebat", "warhead": "Harp başlığı", "guidance system": "Güdüm", "flight altitude": "Uçuş irtifası", "aircraft carried": "Taşınan hava araçları", "sensors and processing systems": "Sensörler", "preceded by": "Önceki model", "succeeded by": "Sonraki model", "developed from": "Geliştirildiği model" };
const MILITARY = /\b(weapons?|rifles?|guns?|pistols?|carbines?|firearms?|handguns?|tanks?|vehicles?|howitzers?|artillery|aircraft|fighters?|bombers?|helicopters?|drones?|uavs?|unmanned|ships?|submarines?|frigates?|destroyers?|carriers?|corvettes?|cruisers?|missiles?|launchers?|military|armou?red|warships?)\b/i;
// Bilgi vermeyen değerler hiç gösterilmez ("See operators", "Unknown" vb.).
const EMPTY = /^(see|refer to)\b|^(n\/?a|unknown|tbd|tba|classified|none|\?+|[-–—]+)$/i;
// Wikidata özellikleri: kullanan, menşe, üretici, ilk uçuş, hizmete giriş.
const CLAIMS = { P137: "Kullananlar", P495: "Menşe", P176: "Üretici", P606: "İlk uçuş", P729: "Hizmete giriş" };

function clean(node) {
  const c = node.cloneNode(true);
  c.querySelectorAll("sup, style, .noprint").forEach(x => x.remove());
  c.querySelectorAll("br, li, p, div").forEach(x => x.append(" · "));
  return c.textContent.replace(/\[[^\]]*\]/g, "").replace(/\s+/g, " ").replace(/\s*·(\s*·)*\s*/g, " · ").replace(/^[ ·]+|[ ·]+$/g, "");
}
// Belirsiz parçalar ("unknown", "see variants", "?" içeren) değerden çıkarılır; geriye bir şey kalmazsa satır gösterilmez.
const VAGUE = /\b(unknown|unconfirmed|unspecified|classified|estimated|est\.|possibly|probably|reportedly|allegedly|tbd|tba|n\/a)(?![a-z])|\bsee\b|\?|:\s*[-–—]*$/i;
const certain = v => v.replace(/\((see|refer to)\b[^)]*\)/gi, "").split(" · ").map(p => p.trim()).filter(p => p && !EMPTY.test(p) && !VAGUE.test(p)).join(" · ");
// Ülke adlarını ve "present" sözcüğünü Türkçeleştirir.
const turkish = v => v.split(/( · | \/ )/).map(part => COUNTRY_TR.get(part) || part).join("").replace(/\bpresent\b/g, "günümüz");
// Bilgi kutusu satırları + (uçaklar için) "Specifications" bölümündeki maddeler.
function readSpecs(doc) {
  const rows = new Map();
  const add = (k, v) => {
    k = k.replace(/\s+/g, " ").replace(/:$/, "").trim();
    v = certain(v || "");
    if (!k || !v || k.length > 40) return;
    const label = LABELS[k.toLowerCase()] || k;
    v = turkish(v);
    if (!rows.has(label)) rows.set(label, v.length > 260 ? v.slice(0, 260) + "…" : v);
  };
  doc.querySelectorAll("table.infobox tr").forEach(tr => {
    const [a, b] = tr.children;
    if (tr.children.length === 2 && (a.tagName === "TH" || a.querySelector("b") || a.textContent.length < 30)) add(clean(a), clean(b));
  });
  const head = [...doc.querySelectorAll("h2, h3")].find(h => /^Specifications/.test(h.id || h.textContent));
  let node = head && (head.parentElement.classList.contains("mw-heading") ? head.parentElement : head).nextElementSibling;
  while (node && !(node.tagName === "H2" || node.querySelector(":scope > h2"))) {
    node.querySelectorAll("li").forEach(li => {
      const text = clean(li), at = text.indexOf(":");
      if (at > 0) add(text.slice(0, at), text.slice(at + 1).trim());
    });
    node = node.nextElementSibling;
  }
  return rows;
}
async function wiki(host, params) {
  const res = await fetch(`https://${host}/w/api.php?format=json&origin=*&` + new URLSearchParams(params));
  return res.json();
}
const parsePage = async title => (await wiki("en.wikipedia.org", { action: "parse", redirects: 1, prop: "text|langlinks|properties", page: title })).parse;
const toDoc = page => new DOMParser().parseFromString(page.text["*"], "text/html");

// Wikidata'daki doğrulanabilir bilgiler; adlar varsa Türkçe etiketleriyle.
async function wikidata(page) {
  const id = ((page.properties || []).find(p => p.name === "wikibase_item") || {})["*"];
  if (!id) return { id: "", values: {} };
  const claims = ((await wiki("www.wikidata.org", { action: "wbgetentities", ids: id, props: "claims" })).entities[id] || {}).claims || {};
  const read = p => (claims[p] || []).filter(c => c.rank !== "deprecated").map(c => ((c.mainsnak || {}).datavalue || {}).value).filter(Boolean);
  const ids = [...new Set(Object.keys(CLAIMS).flatMap(read).map(v => v.id).filter(Boolean))].slice(0, 50);
  const names = ids.length ? (await wiki("www.wikidata.org", { action: "wbgetentities", ids: ids.join("|"), props: "labels", languages: "tr|en" })).entities : {};
  const label = i => { const l = (names[i] || {}).labels || {}; return ((l.tr || l.en) || {}).value; };
  const values = {};
  for (const p of Object.keys(CLAIMS)) {
    const list = read(p).map(v => v.id ? label(v.id) : (String(v.time || "").match(/^\+(\d{4})/) || [])[1]).filter(Boolean);
    if (list.length) values[p] = [...new Set(list)].map(x => COUNTRY_TR.get(x) || x);
  }
  return { id, values };
}

async function loadDetails(system, el) {
  if (!system.wiki) return;
  try {
    const page = await parsePage(system.wiki);
    if (!page) return;
    const doc = toDoc(page);
    const intro = [...doc.querySelectorAll(".mw-parser-output > p")].map(clean).filter(t => t.length > 60).slice(0, 3);
    // Ad başka bir konuya denk geldiyse hiçbir şey gösterme.
    if (!MILITARY.test(intro.join(" "))) return;

    let text = intro, lang = "en";
    const tr = (page.langlinks || []).find(l => l.lang === "tr");
    if (tr && !system.described) {
      const r = await wiki("tr.wikipedia.org", { action: "query", prop: "extracts", exintro: 1, explaintext: 1, titles: tr["*"] });
      const extract = Object.values(r.query.pages)[0].extract;
      if (extract) { text = extract.split("\n").filter(Boolean).slice(0, 4); lang = "tr"; }
    }
    const specs = readSpecs(doc);
    const data = await wikidata(page).catch(() => ({ id: "", values: {} }));

    let { current, former } = readOperators(doc);
    const listTitle = operatorArticle(doc);
    if (listTitle && current.size < 3) {
      const list = await parsePage(listTitle).catch(() => null);
      if (list) {
        const more = readOperators(toDoc(list), true);
        more.current.forEach(c => current.add(c));
        more.former.forEach(c => former.add(c));
      }
    }
    if (!current.size && !former.size) current = new Set(data.values.P137 || []);
    for (const [p, label] of Object.entries(CLAIMS))
      if (p !== "P137" && data.values[p] && !specs.has(label)) specs.set(label, data.values[p].join(" · "));
    // Kullananlar ayrı bölümde gösterilir.
    if (current.size || former.size) specs.delete("Kullananlar");

    const enc = t => encodeURIComponent(t.replace(/ /g, "_"));
    const sources = [["Wikipedia (İngilizce)", "https://en.wikipedia.org/wiki/" + enc(page.title)]];
    if (tr) sources.push(["Wikipedia (Türkçe)", "https://tr.wikipedia.org/wiki/" + enc(tr["*"])]);
    if (data.id) sources.push(["Wikidata", "https://www.wikidata.org/wiki/" + data.id]);
    // Wikipedia maddesinin dayandığı dış kaynaklar.
    const cited = new Map();
    doc.querySelectorAll(".references a.external").forEach(a => {
      const url = a.getAttribute("href") || "";
      if (!/^https?:\/\//.test(url) || /wikipedia|wikimedia|wikidata|web\.archive\.org/.test(url)) return;
      const host = new URL(url).hostname.replace(/^www\./, "");
      if (cited.size < 8 && !cited.has(host)) cited.set(host, [a.textContent.trim().slice(0, 90) || host, url]);
    });
    const anchor = ([name, url]) => `<p class="src"><a href="${U.esc(url)}" target="_blank" rel="noopener">${U.esc(name)}</a></p>`;
    const users = (title, set) => set.size ? `<h2>${title}</h2><p class="para">${[...set].sort((a, b) => a.localeCompare(b, "tr")).map(U.esc).join(", ")}</p>` : "";

    el.innerHTML = `${text.length && !system.described ? `<h2>Ayrıntılı bilgi</h2>${text.map(p => `<p class="para" lang="${lang}">${U.esc(p)}</p>`).join("")}` : ""}
      ${users("Kullanan ülkeler", current)}${users("Eskiden kullananlar", new Set([...former].filter(c => !current.has(c))))}
      ${specs.size ? `<h2>Teknik özellikler</h2><table>${[...specs].slice(0, 40).map(([k, v]) => `<tr><th>${U.esc(k)}</th><td>${U.esc(v)}</td></tr>`).join("")}</table>` : ""}
      <h2>Bilgi kaynakları</h2>${sources.map(anchor).join("")}
      ${cited.size ? `<details><summary>Maddenin dayandığı kaynaklar (${cited.size})</summary>${[...cited.values()].map(anchor).join("")}</details>` : ""}
      <p class="src">Metin ve değerler Wikipedia (CC BY-SA 4.0) ile Wikidata'dan (CC0) alınır. Teknik değerlerin bir kısmı İngilizcedir.</p>`;
  } catch (e) { /* çevrimdışı */ }
}
