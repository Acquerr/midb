// Toplu sistemler: yayın sırasında İngilizce Wikipedia kategorilerinden alınır.
// Bir madde yalnızca kısa tanımı türü doğrularsa, özgür lisanslı görseli ve belirtilen ülkesi varsa eklenir.
const { api, sleep } = require("./find-images.js");
const WIKI = process.env.WIKI_API || "https://en.wikipedia.org/w/api.php";
const LIMIT = 13000, DEPTH = 4, MINUTES = 7, WORKERS = 5;

// [kategori, tür adı, tanımda aranan, kök Wikipedia kategorileri]
const SOURCES = [
  ["sniper-rifles", "Keskin nişancı / anti-materyal tüfeği", /sniper|anti-materiel|anti-tank rifle|marksman rifle/i, "Sniper rifles|Anti-materiel rifles|Anti-tank rifles"],
  ["machine-guns", "Makineli silah", /machine[ -]?gun/i, "Machine guns|Submachine guns"],
  ["pistols", "Tabanca", /pistol|revolver|handgun/i, "Semi-automatic pistols|Revolvers|Machine pistols"],
  ["assault-rifles", "Tüfek", /\b(rifle|carbine)s?\b/i, "Assault rifles|Battle rifles|Carbines|Rifles by country|Bolt-action rifles|Semi-automatic rifles"],
  ["helicopters", "Askeri helikopter", /helicopter|rotorcraft|autogyro|tiltrotor/i, "Military helicopters"],
  ["drones", "İnsansız hava aracı", /unmanned (aerial|combat|air|helicopter)|\buavs?\b|\bdrone|loitering munition/i, "Unmanned military aircraft|Unmanned aerial vehicles by country"],
  ["bombers", "Bombardıman uçağı", /bomber/i, "Bomber aircraft"],
  ["fighter-aircraft", "Askeri uçak", /(fighter|attack|strike|interceptor|trainer|reconnaissance|military|patrol|observation|liaison|transport|surveillance|electronic warfare|tanker)\b.*(aircraft|airplane|aeroplane|monoplane|biplane|triplane|flying boat|floatplane|seaplane|\bjet\b)|\bfighter\b/i, "Fighter aircraft|Attack aircraft|Military trainer aircraft|Military reconnaissance aircraft|Military transport aircraft|Military aircraft by country"],
  ["naval-systems", "Savaş gemisi sınıfı", /class of .*(ship|destroyer|frigate|submarine|corvette|cruiser|battleship|carrier|boat|craft|sweeper|sloop|vessel|monitor|ironclad|minelayer|hunter)|(ship|destroyer|frigate|submarine|corvette|cruiser|battleship|carrier|gunboat|minesweeper|boat|vessel) class/i, "Frigate classes|Destroyer classes|Submarine classes|Cruiser classes|Battleship classes|Corvette classes|Aircraft carrier classes|Patrol boat classes|Mine warfare vessel classes|Amphibious warfare vessel classes|Ship classes of the Royal Navy|Ship classes of the United States Navy"],
  ["tanks", "Tank", /(?<!fuel |storage |water )\btanks?\b(?! (engine|car|locomotive))|tankette|tank destroyer/i, "Tanks by country|Tank destroyers"],
  ["armored-vehicles", "Zırhlı / askeri araç", /armou?red (car|vehicle|personnel|fighting|recovery)|infantry (fighting|mobility) vehicle|personnel carrier|half-track|military (vehicle|truck|light utility|off-road)|reconnaissance vehicle|\bmrap\b|amphibious vehicle/i, "Armoured fighting vehicles by country|Military vehicles by country|Armoured cars|Infantry fighting vehicles|Armoured personnel carriers|Half-tracks|Military trucks"],
  ["artillery", "Topçu sistemi", /howitzer|field gun|artillery|\bmortar\b|rocket launcher|cannon|anti-tank gun|self-propelled gun|mountain gun|naval gun|siege gun|coastal gun|autocannon/i, "Artillery by country|Howitzers|Field artillery|Mortars|Self-propelled artillery|Anti-tank guns|Naval guns|Autocannon"],
  ["missile-defense", "Füze / savunma sistemi", /missile|anti-aircraft|air[ -]defen[cs]e|\bradar\b|close-in weapon/i, "Missiles by country|Surface-to-air missiles|Anti-aircraft guns|Military radars"]
];
const COUNTRIES = [["south korean?", "Güney Kore"], ["north korean?", "Kuzey Kore"], ["south african?", "Güney Afrika"], ["new zealand", "Yeni Zelanda"], ["west german|east german|german|germany", "Almanya"], ["american|united states|u\\.s\\.|us (navy|army|air force)", "ABD"], ["british|english|royal navy|united kingdom", "Birleşik Krallık"], ["soviet", "SSCB"], ["russian?", "Rusya"], ["chinese|china", "Çin"], ["french|france", "Fransa"], ["italian|italy", "İtalya"], ["swedish|sweden", "İsveç"], ["swiss|switzerland", "İsviçre"], ["austrian?", "Avusturya"], ["belgian|belgium", "Belçika"], ["spanish|spain", "İspanya"], ["polish|poland", "Polonya"], ["czechoslovak(ian|ia)?", "Çekoslovakya"], ["czech", "Çekya"], ["slovak(ian|ia)?", "Slovakya"], ["hungarian|hungary", "Macaristan"], ["finnish|finland", "Finlandiya"], ["dutch|netherlands", "Hollanda"], ["danish|denmark", "Danimarka"], ["israeli?", "İsrail"], ["iranian|iran", "İran"], ["turkish|turkey|türkiye", "Türkiye"], ["japan(ese)?", "Japonya"], ["indian|india", "Hindistan"], ["pakistani?", "Pakistan"], ["canadian|canada", "Kanada"], ["australian?", "Avustralya"], ["brazil(ian)?", "Brezilya"], ["argentin(e|a|ian)", "Arjantin"], ["mexican|mexico", "Meksika"], ["colombian?", "Kolombiya"], ["cuban?", "Küba"], ["egyptian|egypt", "Mısır"], ["emirati|united arab emirates", "BAE"], ["singapor(e|ean)", "Singapur"], ["indonesian?", "Endonezya"], ["burmese|myanmar", "Myanmar"], ["ukrain(e|ian)", "Ukrayna"], ["bulgarian?", "Bulgaristan"], ["romanian?", "Romanya"], ["serbian?", "Sırbistan"], ["yugoslav(ia|ian)?", "Yugoslavya"], ["croatian?", "Hırvatistan"], ["greek|greece", "Yunanistan"], ["portuguese|portugal", "Portekiz"], ["norwegian|norway", "Norveç"], ["kazakh(stani)?", "Kazakistan"], ["azerbaijani?", "Azerbaycan"]]
  .map(([p, name]) => [new RegExp(`(?<![a-z])(${p})(?![a-z])`, "i"), name]);
const NOT = /manufacturer|company|\blist of\b|battle of|operation|museum|video game|fictional|squadron|regiment|brigade|battalion|air base|airport|\bengine\b|cartridge|ammunition|\bsoldier|officer|engineer|designer|\bborn\b|programme|disambiguation|model kit|toy/i;
const BAD_IMAGE = /logo|patch|insignia|emblem|badge|\bmap\b|diagram|drawing|silhouette|seal of|flag of|roundel|\.svg$/i;
const SKIP_CATEGORY = /people|operators|units|battles|manufacturers|compan|films|games|museum|accidents|incidents|fictional|engines|ammunition|cartridges|squadron|designers|culture|stubs? by/i;

const countries = text => COUNTRIES.filter(([re]) => re.test(text)).map(c => c[1]).slice(0, 3);

module.exports = async function importSystems() {
  const items = new Map(), visited = new Set(), queue = [];
  let errors = 0;
  for (const [cat, role, match, roots] of SOURCES) roots.split("|").forEach(name => queue.push({ name: "Category:" + name, depth: 0, cat, role, match }));
  // Genişlik öncelikli: süre biterse her türden en üst düzey kategoriler alınmış olur.
  queue.sort((a, b) => a.depth - b.depth);
  const deadline = Date.now() + MINUTES * 60e3;

  async function pages(job) {
    const found = new Map();
    let next = {};
    do {
      const data = await api(WIKI, { generator: "categorymembers", gcmtitle: job.name, gcmtype: "page", gcmnamespace: 0, gcmlimit: 50, prop: "description|pageimages", piprop: "thumbnail|name", pilicense: "free", pithumbsize: 960, pilimit: 50, ...next });
      for (const p of Object.values((data.query || {}).pages || {})) found.set(p.title, { ...found.get(p.title), ...p });
      next = data.continue;
    } while (next && Date.now() < deadline);
    for (const p of found.values()) {
      const desc = p.description || "";
      if (items.size >= LIMIT || items.has(p.title) || !p.thumbnail || BAD_IMAGE.test(p.pageimage)) continue;
      if (!job.match.test(desc) || NOT.test(desc) || /^list of/i.test(p.title)) continue;
      // Ülke maddenin tanımından, yoksa kategori adından ("German fighter aircraft") alınır.
      const from = countries(desc), origin = from.length ? from : countries(job.name);
      if (!origin.length) continue;
      items.set(p.title, { cat: job.cat, role: job.role, wiki: p.title, name: p.title.replace(/\s*\([^)]*\)$/, "").replace(/-class (.+)$/, " sınıfı ($1)"), country: origin.join(" / "),
        thumb: { src: p.thumbnail.source, file: "File:" + p.pageimage, page: "https://commons.wikimedia.org/wiki/File:" + encodeURIComponent(p.pageimage), by: "", license: "" } });
    }
  }
  async function subcategories(job) {
    if (job.depth >= DEPTH) return;
    let next = {};
    do {
      const data = await api(WIKI, { list: "categorymembers", cmtitle: job.name, cmtype: "subcat", cmlimit: 500, ...next });
      for (const c of (data.query || {}).categorymembers || []) if (!SKIP_CATEGORY.test(c.title)) queue.push({ ...job, name: c.title, depth: job.depth + 1 });
      next = data.continue;
    } while (next);
  }

  let at = 0, busy = 0;
  await Promise.all(Array.from({ length: WORKERS }, async () => {
    while ((at < queue.length || busy) && Date.now() < deadline && items.size < LIMIT && errors < 40) {
      const job = queue[at];
      if (!job) { await sleep(50); continue; }
      at++;
      if (visited.has(job.name)) continue;
      visited.add(job.name);
      busy++;
      try { await subcategories(job); await pages(job); } catch (e) { errors++; }
      busy--;
    }
  }));
  console.log(`Kategori taraması: ${visited.size} kategori, ${items.size} madde, ${errors} hata.`);
  return [...items.values()];
};
