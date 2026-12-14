// Yayın sırasında her sistem için özgür lisanslı görsel arar. Görseli bulunamayan sistem yayınlanmaz.
// Sıra: Wikipedia makale görseli → Wikimedia Commons (sıkı doğrulama).
const WIKI = process.env.WIKI_API || "https://en.wikipedia.org/w/api.php";
const COMMONS = process.env.COMMONS_API || "https://commons.wikimedia.org/w/api.php";
const AGENT = "MilIntelDB/1.0 (https://midb.aberattascii.workers.dev; miltechencyclopedia@gmail.com)";
const MILITARY = /\b(weapons?|rifles?|guns?|pistols?|carbines?|firearms?|handguns?|tanks?|vehicles?|carriers?|howitzers?|artillery|mortars?|aircraft|airplanes?|monoplanes?|autogyros?|fighters?|bombers?|helicopters?|rotorcraft|drones?|uavs?|unmanned|ships?|submarines?|frigates?|destroyers?|corvettes?|cruisers?|cutters?|missiles?|rockets?|launchers?|military|armou?red|air defen[cs]e|interceptors?|warships?|revolvers?|cannons?|autocannons?|tankettes?|radars?|seaplanes?|biplanes?|triplanes?|flying boats?|half-tracks?|torpedo boats?|patrol boats?|missile boats?|minesweepers?|minelayers?|ironclads?|sloops?|battleships?|gunboats?|autogiros?)\b/i;
const NOT_A_SYSTEM = /\b(politician|actor|actress|singer|footballer|cricketer|author|businessman|born|given name|surname|village|town|city|district|river|film|album|song|band|genus|species|plant|animal)\b/i;
// Commons dosyasının başlığı/açıklaması/kategorileri sistemin türünü doğrulamalı.
const HINTS = { "assault-rifles": /rifle|carbine/i, "sniper-rifles": /rifle|sniper/i, "machine-guns": /machine[ -]?gun/i, pistols: /pistol|handgun/i, tanks: /\btanks?\b/i, "armored-vehicles": /armou?red|infantry fighting|personnel carrier|military vehicle|\bapc\b|\bifv\b/i, artillery: /howitzer|artillery|self-propelled gun|field gun|obusier|haubits|cannon/i, "fighter-aircraft": /aircraft|fighter|\bjets?\b/i, bombers: /aircraft|bomber/i, helicopters: /helicopter/i, drones: /drone|\buav\b|unmanned/i, "naval-systems": /warship|submarine|frigate|destroyer|corvette|cruiser|aircraft carrier|navy ship/i, "missile-defense": /missile|air[ -]defen[cs]e|anti-aircraft|launcher/i };
const PEOPLE = /\b(portraits?|people|men|women|politicians?|members of|ministers?|mayors?|births|deaths|born|faces|selfies?|wedding|family|conference|ceremony)\b/i;
const GENERIC = new Set(["class", "submarine", "frigate", "destroyer", "missile", "system", "aircraft", "tank", "rifle", "pistol", "gun", "the"]);
const BAD = /logo|patch|insignia|emblem|badge|\bmap\b|diagram|drawing|silhouette|seal of|flag of|roundel|coat.of.arms|[_ ]coa\.|\bcrest\b/i;

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function getJson(url, tries = 5) {
  for (let i = 1; ; i++) {
    let wait = 1000 * i;
    try {
      const res = await fetch(url, { headers: { "user-agent": AGENT }, signal: AbortSignal.timeout(20000) });
      if (res.ok) {
        const data = await res.json();
        // API yoğunlukta 200 ile hata döndürebilir: boş sonuç sayılmaz, yeniden denenir.
        if (!data.error || !/ratelimited|maxlag|readonly|internal_api/.test(data.error.code) || i >= tries) return data;
      }
      wait = Math.min(Number(res.headers.get("retry-after")) * 1000 || wait * 2, 30000);
      if (i >= tries) throw new Error("HTTP " + res.status + " " + url);
    } catch (e) { if (i >= tries) throw e; }
    await sleep(wait);
  }
}
const api = (base, params) => getJson(base + "?" + new URLSearchParams({ action: "query", format: "json", ...params }));
const words = t => String(t).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/ı/g, "i").split(/[^a-z0-9]+/).filter(Boolean);
const plain = html => String(html || "").replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&#0?39;/g, "'").replace(/&quot;/g, '"').replace(/&[a-z#0-9]+;/gi, " ").replace(/\s+/g, " ").trim().slice(0, 80);
const credit = meta => ({ by: plain((meta.Artist || {}).value), license: plain((meta.LicenseShortName || {}).value) });

// Yanlış fotoğrafı önlemek için üç şart: model adı dosya başlığında geçmeli, dosyanın
// açıklaması/kategorileri sistemin türünü doğrulamalı, kişi fotoğrafı olmamalı.
function sameModel(title, system, context) {
  const clean = title.replace(/^File:|\.[a-z]{3,4}$/gi, ""), file = words(clean), all = words(system.query);
  let want = all.filter(w => !GENERIC.has(w));
  if (want.join("").length < 3 || want.every(w => w === "type" || /^\d+$/.test(w))) want = all;
  const joined = want.join("");
  if (joined.length < 2 || BAD.test(clean)) return false;
  // Rakamsız tek kelime ("Arpan", "Wolf") kişi veya başka konu olabilir: adla arama yapılmaz.
  if (want.length === 1 && /^[a-z]+$/.test(want[0])) return false;
  if (!want.every(w => file.includes(w)) && !(joined.length >= 5 && file.join("").includes(joined))) return false;
  const text = clean + " " + context;
  return HINTS[system.category].test(text) && !PEOPLE.test(text);
}

async function fromArticles(systems, found) {
  // Toplu maddelerin görseli tarama sırasında alınmıştır.
  systems.filter(s => s.thumb && !s.strict).forEach(s => found.set(s.id, { ...s.thumb }));
  const list = systems.filter(s => s.wiki && !s.thumb && !s.strict);
  for (let i = 0; i < list.length; i += 50) {
    const part = list.slice(i, i + 50), titles = [...new Set(part.map(s => s.wiki))];
    const pages = [], moved = new Map();
    let next = {};
    do {
      const data = await api(WIKI, { redirects: 1, prop: "pageimages|description", piprop: "thumbnail|name", pilicense: "free", pithumbsize: 960, pilimit: 50, titles: titles.join("|"), ...next });
      const q = data.query || {};
      [...(q.normalized || []), ...(q.redirects || [])].forEach(x => moved.set(x.from, x.to));
      Object.values(q.pages || {}).forEach(p => pages.push(p));
      next = data.continue;
    } while (next);
    for (const s of part) {
      let title = s.wiki;
      for (let n = 0; n < 3 && moved.has(title); n++) title = moved.get(title);
      const same = pages.filter(p => p.title === title);
      const thumb = same.find(p => p.thumbnail), desc = (same.find(p => p.description) || {}).description;
      // Makale askeri bir konu değilse (ör. aynı adlı hayvan) görselini alma.
      if (!thumb || !desc || !MILITARY.test(desc) || NOT_A_SYSTEM.test(desc) || BAD.test(thumb.pageimage) || /\.svg$/i.test(thumb.pageimage)) continue;
      found.set(s.id, { src: thumb.thumbnail.source, file: "File:" + thumb.pageimage, page: "https://commons.wikimedia.org/wiki/File:" + encodeURIComponent(thumb.pageimage), by: "", license: "" });
    }
    await sleep(100);
  }
  // Yazar ve lisans bilgisi
  const byFile = new Map();
  for (const f of found.values()) (byFile.get(f.file) || byFile.set(f.file, []).get(f.file)).push(f);
  // Künyesi önceki yayından gelen görseller yeniden sorulmaz.
  const files = [...byFile.keys()].filter(f => f && byFile.get(f).some(x => !x.by && !x.license));
  for (let i = 0; i < files.length; i += 50) {
    let q = {};
    try { q = (await api(WIKI, { prop: "imageinfo", iiprop: "url|extmetadata", iiextmetadatafilter: "Artist|LicenseShortName", titles: files.slice(i, i + 50).join("|") })).query || {}; } catch (e) { /* künye sonraki yayında tamamlanır */ }
    const back = new Map((q.normalized || []).map(x => [x.to, x.from]));
    for (const p of Object.values(q.pages || {})) {
      const info = (p.imageinfo || [])[0];
      if (!info) continue;
      const asked = back.get(p.title) || p.title;
      for (const f of byFile.get(asked) || []) Object.assign(f, credit(info.extmetadata || {}), { page: info.descriptionurl });
    }
    await sleep(100);
  }
}

async function fromCommons(s) {
  const data = await api(COMMONS, { generator: "search", gsrnamespace: 6, gsrlimit: 15, prop: "imageinfo", iiprop: "url|extmetadata", iiurlwidth: 960, gsrsearch: "filetype:bitmap " + s.query });
  const hit = Object.values((data.query || {}).pages || {}).sort((a, b) => a.index - b.index).find(p => {
    if (!p.imageinfo) return false;
    const meta = p.imageinfo[0].extmetadata || {};
    return sameModel(p.title, s, [meta.ImageDescription, meta.Categories, meta.ObjectName].map(m => String((m || {}).value || "").replace(/<[^>]*>|\|/g, " ")).join(" "));
  });
  if (!hit) return null;
  const info = hit.imageinfo[0];
  return { src: info.thumburl, page: info.descriptionurl, ...credit(info.extmetadata || {}) };
}

module.exports = async function findImages(systems) {
  const found = new Map();
  await fromArticles(systems, found);
  const source = { wikipedia: found.size, commons: 0 };
  let errors = 0;
  for (const s of systems.filter(x => !found.has(x.id))) {
    try {
      const img = await fromCommons(s);
      if (img) { source.commons++; found.set(s.id, img); }
    } catch (e) { errors++; if (errors > systems.length * 0.03) throw e; }
    await sleep(120);
  }
  // Kaynaklara ulaşılamadıysa yayını durdur: eski site yayında kalır.
  if (found.size < systems.length * 0.3) throw new Error("Görsel kaynaklarına ulaşılamadı: " + found.size + "/" + systems.length);
  return { found, source, errors };
};

Object.assign(module.exports, { sameModel, api, getJson, MILITARY, NOT_A_SYSTEM, sleep });
