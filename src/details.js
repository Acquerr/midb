// Sistem sayfasını Wikipedia ve Wikidata bilgileriyle zenginleştirir.
const LABELS = { "type": "Tür", "place of origin": "Menşe", "in service": "Hizmet süresi", "used by": "Kullananlar", "wars": "Kullanıldığı savaşlar", "designer": "Tasarımcı", "designed": "Tasarım yılı", "manufacturer": "Üretici", "produced": "Üretim yılları", "no. built": "Üretilen adet", "number built": "Üretilen adet", "variants": "Versiyonlar", "mass": "Ağırlık", "weight": "Ağırlık", "length": "Uzunluk", "barrel length": "Namlu uzunluğu", "width": "Genişlik", "height": "Yükseklik", "crew": "Mürettebat", "passengers": "Yolcu", "capacity": "Kapasite", "caliber": "Kalibre", "cartridge": "Fişek", "action": "Çalışma sistemi", "rate of fire": "Atış hızı", "muzzle velocity": "Namlu çıkış hızı", "effective firing range": "Etkili menzil", "maximum firing range": "Azami menzil", "feed system": "Besleme", "sights": "Nişangâh", "armor": "Zırh", "armour": "Zırh", "main armament": "Ana silah", "secondary armament": "Yardımcı silah", "armament": "Silahlar", "engine": "Motor", "powerplant": "Motor", "power/weight": "Güç/ağırlık", "suspension": "Süspansiyon", "operational range": "Menzil", "range": "Menzil", "maximum speed": "Azami hız", "cruise speed": "Seyir hızı", "speed": "Hız", "combat range": "Muharebe menzili", "ferry range": "İntikal menzili", "endurance": "Havada/denizde kalış", "service ceiling": "Servis tavanı", "rate of climb": "Tırmanma hızı", "wingspan": "Kanat açıklığı", "wing area": "Kanat alanı", "empty weight": "Boş ağırlık", "gross weight": "Toplam ağırlık", "max takeoff weight": "Azami kalkış ağırlığı", "main rotor diameter": "Ana rotor çapı", "role": "Görev", "national origin": "Menşe ülke", "first flight": "İlk uçuş", "introduction": "Hizmete giriş", "introduced": "Hizmete giriş", "status": "Durum", "primary user": "Ana kullanıcı", "primary users": "Ana kullanıcılar", "builders": "Tersane", "operators": "Kullananlar", "built": "Yapım yılları", "in commission": "Hizmet yılları", "completed": "Tamamlanan", "active": "Aktif", "displacement": "Deplasman", "beam": "Genişlik", "draught": "Su çekimi", "draft": "Su çekimi", "propulsion": "Tahrik", "complement": "Mürettebat", "warhead": "Harp başlığı", "guidance system": "Güdüm", "flight altitude": "Uçuş irtifası", "aircraft carried": "Taşınan hava araçları", "sensors and processing systems": "Sensörler", "preceded by": "Önceki model", "succeeded by": "Sonraki model", "developed from": "Geliştirildiği model" };
const MILITARY = /\b(weapons?|rifles?|guns?|pistols?|carbines?|firearms?|handguns?|tanks?|vehicles?|howitzers?|artillery|aircraft|fighters?|bombers?|helicopters?|drones?|uavs?|unmanned|ships?|submarines?|frigates?|destroyers?|carriers?|corvettes?|cruisers?|missiles?|launchers?|military|armou?red|warships?|revolvers?|cannons?|radars?|seaplanes?|biplanes?|flying boats?|half-tracks?|battleships?|gunboats?|minesweepers?|tankettes?|mortars?|boats?)\b/i;
// Bilgi vermeyen değerler hiç gösterilmez ("See operators", "Unknown" vb.).
const EMPTY = /^(see|refer to)\b|^(n\/?a|unknown|tbd|tba|classified|none|\?+|[-–—]+)$/i;
function clean(node) {
  const c = node.cloneNode(true);
  c.querySelectorAll("sup, style, .noprint").forEach(x => x.remove());
  c.querySelectorAll("br, li, p, div").forEach(x => x.append(" · "));
  return c.textContent.replace(/\[[^\]]*\]/g, "").replace(/\s+/g, " ").replace(/\s*·(\s*·)*\s*/g, " · ").replace(/^[ ·]+|[ ·]+$/g, "");
}
// Bilgi taşımayan parçalar ("unknown", "see variants", "?") atılır; boş kalan satır diğer kaynaklardan doldurulur.
const certain = v => v.replace(/\((see|refer to)\b[^)]*\)/gi, "").split(" · ").map(p => p.trim())
  .filter(p => p && !EMPTY.test(p) && !/:\s*(unknown|n\/?a|tbd|tba|\?+|[-–—]+)?$/i.test(p)).join(" · ");
// Ülke adlarını ve "present" sözcüğünü Türkçeleştirir.
const turkish = v => v.split(/( · | \/ )/).map(part => COUNTRY_TR.get(part) || part).join("").replace(/\bpresent\b/g, "günümüz");
// Bilgi kutusu satırları + (uçaklar için) "Specifications" bölümündeki maddeler.
function readSpecs(doc, labels = LABELS) {
  const rows = new Map();
  const add = (k, v) => {
    k = k.replace(/\s+/g, " ").replace(/:$/, "").trim();
    v = certain(v || "");
    if (!k || !v || k.length > 40) return;
    const label = labels[k.toLocaleLowerCase(labels === LABELS ? "en" : "tr")];
    // Türkçe kutudan yalnızca karşılığı bilinen satırlar alınır.
    if (!label && labels !== LABELS) return;
    const name = label || k;
    v = turkish(v);
    if (!rows.has(name)) rows.set(name, v.length > 260 ? v.slice(0, 260) + "…" : v);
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
// Türkçe ülke adları (Wikidata etiketleri zaten Türkçe gelebilir).
// system.users: elle yazılan ve önceden derlenen kullanıcılar; listeyle birleştirilir.
const KNOWN = new Set(["Amerika Birleşik Devletleri", "Sovyetler Birliği", "Birleşik Krallık", "Güney Kore", "Kuzey Kore"].concat(["TR","DE","FR","IT","ES","PL","GR","NL","BE","NO","DK","SE","FI","CH","AT","PT","CZ","SK","HU","RO","BG","HR","RS","UA","RU","IL","EG","SA","AE","QA","BH","KW","OM","JO","LB","IQ","IR","PK","IN","BD","CN","JP","TW","TH","MY","SG","ID","PH","VN","AU","NZ","CA","MX","BR","AR","CL","CO","PE","ZA","MA","DZ","TN","NG","KE","ET","AZ","KZ","UZ","AF","LT","LV","EE","SI","AL","MK","BA","ME","CY","IE","LU","IS"].map(c => new Intl.DisplayNames(["tr"], { type: "region" }).of(c))));

async function loadDetails(system, el) {
  if (!system.wiki) return;
  try {
    const page = await parsePage(system.wiki);
    if (!page) return;
    const doc = toDoc(page);
    const intro = [...doc.querySelectorAll(".mw-parser-output p")].filter(p => !p.closest("table, figure, .navbox, .hatnote")).map(clean).filter(t => t.length > 60).slice(0, 3);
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
    // İngilizce maddede olmayan satırlar önce Türkçe maddeden, sonra Wikidata'dan tamamlanır.
    const trPage = tr ? await parsePage(tr["*"], "tr.wikipedia.org").catch(() => null) : null;
    if (trPage) for (const [k, v] of readSpecs(toDoc(trPage), TR_LABELS)) if (!specs.has(k)) specs.set(k, v);
    const data = await wikidata(page).catch(() => ({ id: "", values: {} }));
    let { current, former } = readOperators(doc);
    const listTitle = operatorArticle(doc);
    if (listTitle) {
      const list = await parsePage(listTitle).catch(() => null);
      if (list) {
        const more = readOperators(toDoc(list), true);
        more.current.forEach(c => current.add(c));
        more.former.forEach(c => former.add(c));
      }
    }
    // Wikidata'da kayıtlı ülkeler de eklenir (yalnızca ülke adı olanlar).
    for (const name of data.values.P137 || []) {
      const country = COUNTRY_TR.get(name) || (KNOWN.has(name) ? COUNTRY_TR.canon(name) : "");
      if (country && !former.has(country)) current.add(country);
    }
    for (const name of system.users || []) if (!former.has(COUNTRY_TR.canon(name))) current.add(COUNTRY_TR.canon(name));
    for (const [p, label] of Object.entries(CLAIMS))
      if (p !== "P137" && data.values[p] && !specs.has(label)) specs.set(label, data.values[p].join(" · "));
    // Kullananlar ayrı bölümde gösterilir.
    if (current.size > 2 || former.size > 2) ["Kullananlar", "Ana kullanıcı", "Ana kullanıcılar"].forEach(k => specs.delete(k));
    if (specs.get("Durum")) specs.set("Durum", specs.get("Durum").replace(/^In service/i, "Hizmette").replace(/^Retired/i, "Hizmetten çekildi"));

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

    // Tam liste gösterilirken özet tablosundaki kısa liste kaldırılır.
    if (current.size) document.querySelector("#users-summary")?.remove();

    el.innerHTML = `${text.length && !system.described ? `<h2>Ayrıntılı bilgi</h2>${text.map(p => `<p class="para" lang="${lang}">${U.esc(p)}</p>`).join("")}` : ""}
      ${users("Kullanan ülkeler", current)}${users("Eskiden kullananlar", new Set([...former].filter(c => !current.has(c))))}
      ${extraSections(doc, trPage && toDoc(trPage))}<div id="photos"></div>
      ${specs.size ? `<h2>Teknik özellikler</h2><table>${[...specs].slice(0, 40).map(([k, v]) => `<tr><th>${U.esc(k)}</th><td>${U.esc(v)}</td></tr>`).join("")}</table>` : ""}
      <h2>Bilgi kaynakları</h2>${sources.map(anchor).join("")}
      ${cited.size ? `<details><summary>Maddenin dayandığı kaynaklar (${cited.size})</summary>${[...cited.values()].map(anchor).join("")}</details>` : ""}
      <p class="src">Metin ve değerler Wikipedia (CC BY-SA 4.0) ile Wikidata'dan (CC0) alınır. Teknik değerlerin bir kısmı İngilizcedir.</p>`;
    await gallery(page.title, el.querySelector("#photos"), system.name);
  } catch (e) { /* çevrimdışı */ }
}
