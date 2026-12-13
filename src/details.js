// Sistem sayfasını Wikipedia'daki açıklama ve teknik özelliklerle zenginleştirir (CC BY-SA 4.0).
const LABELS = { "type": "Tür", "place of origin": "Menşe", "in service": "Hizmet süresi", "used by": "Kullananlar", "wars": "Kullanıldığı savaşlar", "designer": "Tasarımcı", "designed": "Tasarım yılı", "manufacturer": "Üretici", "produced": "Üretim yılları", "no. built": "Üretilen adet", "number built": "Üretilen adet", "variants": "Versiyonlar", "mass": "Ağırlık", "weight": "Ağırlık", "length": "Uzunluk", "barrel length": "Namlu uzunluğu", "width": "Genişlik", "height": "Yükseklik", "crew": "Mürettebat", "passengers": "Yolcu", "capacity": "Kapasite", "caliber": "Kalibre", "cartridge": "Fişek", "action": "Çalışma sistemi", "rate of fire": "Atış hızı", "muzzle velocity": "Namlu çıkış hızı", "effective firing range": "Etkili menzil", "maximum firing range": "Azami menzil", "feed system": "Besleme", "sights": "Nişangâh", "armor": "Zırh", "armour": "Zırh", "main armament": "Ana silah", "secondary armament": "Yardımcı silah", "armament": "Silahlar", "engine": "Motor", "powerplant": "Motor", "power/weight": "Güç/ağırlık", "suspension": "Süspansiyon", "operational range": "Menzil", "range": "Menzil", "maximum speed": "Azami hız", "cruise speed": "Seyir hızı", "speed": "Hız", "combat range": "Muharebe menzili", "ferry range": "İntikal menzili", "endurance": "Havada/denizde kalış", "service ceiling": "Servis tavanı", "rate of climb": "Tırmanma hızı", "wingspan": "Kanat açıklığı", "wing area": "Kanat alanı", "empty weight": "Boş ağırlık", "gross weight": "Toplam ağırlık", "max takeoff weight": "Azami kalkış ağırlığı", "main rotor diameter": "Ana rotor çapı", "role": "Görev", "national origin": "Menşe ülke", "first flight": "İlk uçuş", "introduction": "Hizmete giriş", "introduced": "Hizmete giriş", "status": "Durum", "primary user": "Ana kullanıcı", "primary users": "Ana kullanıcılar", "builders": "Tersane", "operators": "Kullananlar", "built": "Yapım yılları", "in commission": "Hizmet yılları", "completed": "Tamamlanan", "active": "Aktif", "displacement": "Deplasman", "beam": "Genişlik", "draught": "Su çekimi", "draft": "Su çekimi", "propulsion": "Tahrik", "complement": "Mürettebat", "warhead": "Harp başlığı", "guidance system": "Güdüm", "flight altitude": "Uçuş irtifası", "aircraft carried": "Taşınan hava araçları", "sensors and processing systems": "Sensörler", "preceded by": "Önceki model", "succeeded by": "Sonraki model", "developed from": "Geliştirildiği model" };
const MILITARY = /\b(weapons?|rifles?|guns?|pistols?|carbines?|firearms?|handguns?|tanks?|vehicles?|howitzers?|artillery|aircraft|fighters?|bombers?|helicopters?|drones?|uavs?|unmanned|ships?|submarines?|frigates?|destroyers?|carriers?|corvettes?|cruisers?|missiles?|launchers?|military|armou?red|warships?)\b/i;

function clean(node) {
  const c = node.cloneNode(true);
  c.querySelectorAll("sup, style, .noprint").forEach(x => x.remove());
  c.querySelectorAll("br, li, p, div").forEach(x => x.append(" · "));
  return c.textContent.replace(/\[[^\]]*\]/g, "").replace(/\s+/g, " ").replace(/( · )+/g, " · ").replace(/^[ ·]+|[ ·]+$/g, "");
}
// Bilgi kutusu satırları + (uçaklar için) "Specifications" bölümündeki maddeler.
function readSpecs(doc) {
  const rows = new Map();
  const add = (k, v) => {
    k = k.replace(/\s+/g, " ").replace(/:$/, "").trim();
    if (!k || !v || k.length > 40) return;
    const label = LABELS[k.toLowerCase()] || k;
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
  return [...rows].slice(0, 40);
}

async function loadDetails(system, el) {
  if (!system.wiki) return;
  try {
    const res = await fetch("https://en.wikipedia.org/w/api.php?action=parse&format=json&origin=*&redirects=1&prop=text|langlinks&page=" + encodeURIComponent(system.wiki));
    const page = (await res.json()).parse;
    if (!page) return;
    const doc = new DOMParser().parseFromString(page.text["*"], "text/html");
    const intro = [...doc.querySelectorAll(".mw-parser-output > p")].map(clean).filter(t => t.length > 60).slice(0, 3);
    // Ad başka bir konuya denk geldiyse hiçbir şey gösterme.
    if (!doc.querySelector("table.infobox") && !MILITARY.test(intro[0] || "")) return;
    if (!MILITARY.test(intro.join(" "))) return;

    let text = intro, lang = "İngilizce";
    const tr = (page.langlinks || []).find(l => l.lang === "tr");
    if (tr) {
      const r = await fetch("https://tr.wikipedia.org/w/api.php?action=query&format=json&origin=*&prop=extracts&exintro&explaintext&titles=" + encodeURIComponent(tr["*"]));
      const extract = Object.values((await r.json()).query.pages)[0].extract;
      if (extract) { text = extract.split("\n").filter(Boolean).slice(0, 4); lang = "Türkçe"; }
    }
    const specs = readSpecs(doc);
    const link = "https://en.wikipedia.org/wiki/" + encodeURIComponent(page.title.replace(/ /g, "_"));
    el.innerHTML = `${text.length ? `<h2>Ayrıntılı bilgi</h2>${text.map(p => `<p class="para" lang="${lang === "Türkçe" ? "tr" : "en"}">${U.esc(p)}</p>`).join("")}` : ""}
      ${specs.length ? `<h2>Teknik özellikler</h2><table lang="en">${specs.map(([k, v]) => `<tr><th>${U.esc(k)}</th><td>${U.esc(v)}</td></tr>`).join("")}</table>` : ""}
      <p class="src">Metin (${lang}) ve değerler: <a href="${U.esc(link)}" target="_blank" rel="noopener">Wikipedia</a>, CC BY-SA 4.0. Değerler özgün dilinde (İngilizce) gösterilir.</p>`;
    if (text.length) document.querySelectorAll(".auto").forEach(x => x.remove());
  } catch (e) { /* çevrimdışı */ }
}
