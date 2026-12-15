// Toplu sistemler: yayın sırasında İngilizce Wikipedia kategorilerinden alınır.
// Bir madde yalnızca kısa tanımı türü doğrularsa, özgür lisanslı görseli ve belirtilen ülkesi varsa eklenir.
const { api, sleep } = require("./find-images.js");
const { claims, labels, values } = require("./enrich.js");
const WIKI = process.env.WIKI_API || "https://en.wikipedia.org/w/api.php";
// Kategoriler dengeli kalsın diye her birinde en fazla CAP sistem olur.
const CAP = 1100, DEPTH = 5, MINUTES = 8, WORKERS = 4;
// Bu sayı artırılıp yayınlanırsa katalog bir kez yeniden taranır, sonra yine donar.
const ROUND = 2;

// [kategori, tür adı, tanımda aranan, kök Wikipedia kategorileri]
const SOURCES = [
  ["sniper-rifles", "Keskin nişancı / anti-materyal tüfeği", /sniper|anti-materiel|anti-tank rifle|marksman rifle|\brifle\b/i, "Sniper rifles|Designated marksman rifles|Anti-materiel rifles|Anti-tank rifles"],
  ["machine-guns", "Makineli silah", /machine[ -]?gun/i, "Machine guns|Submachine guns"],
  ["pistols", "Tabanca", /pistol|revolver|handgun/i, "Semi-automatic pistols|Revolvers|Machine pistols"],
  ["assault-rifles", "Tüfek", /\b(rifle|carbine)s?\b/i, "Assault rifles|Battle rifles|Carbines|Rifles by country|Bolt-action rifles|Semi-automatic rifles"],
  ["helicopters", "Askeri helikopter", /helicopter|rotorcraft|autogyro|tiltrotor/i, "Military helicopters|Attack helicopters|Military transport helicopters|Anti-submarine helicopters"],
  ["drones", "İnsansız hava aracı", /unmanned (aerial|combat|air|helicopter)|\buavs?\b|\bdrone|loitering munition/i, "Unmanned military aircraft|Unmanned aerial vehicles by country|Loitering munitions|Target drones|Unmanned military aircraft of the United States"],
  ["bombers", "Bombardıman uçağı", /bomber/i, "Bomber aircraft|World War II bombers|Strategic bombers|Dive bombers|Torpedo bombers"],
  ["fighter-aircraft", "Askeri uçak", /(fighter|attack|strike|interceptor|trainer|reconnaissance|military|patrol|observation|liaison|transport|surveillance|electronic warfare|tanker)\b.*(aircraft|airplane|aeroplane|monoplane|biplane|triplane|flying boat|floatplane|seaplane|\bjet\b)|\bfighter\b/i, "Fighter aircraft|Attack aircraft|Military trainer aircraft|Military reconnaissance aircraft|Military transport aircraft|Military aircraft by country"],
  ["naval-systems", "Savaş gemisi sınıfı", /class of .*(ship|destroyer|frigate|submarine|corvette|cruiser|battleship|carrier|boat|craft|sweeper|sloop|vessel|monitor|ironclad|minelayer|hunter)|(ship|destroyer|frigate|submarine|corvette|cruiser|battleship|carrier|gunboat|minesweeper|boat|vessel) class/i, "Frigate classes|Destroyer classes|Submarine classes|Cruiser classes|Battleship classes|Corvette classes|Aircraft carrier classes|Patrol boat classes|Mine warfare vessel classes|Amphibious warfare vessel classes|Ship classes of the Royal Navy|Ship classes of the United States Navy"],
  ["tanks", "Tank", /(?<!fuel |storage |water )\btanks?\b(?! (engine|car|locomotive))|tankette|tank destroyer/i, "Tanks by country|Tank destroyers"],
  ["armored-vehicles", "Zırhlı / askeri araç", /armou?red (car|vehicle|personnel|fighting|recovery)|infantry (fighting|mobility) vehicle|personnel carrier|half-track|military (vehicle|truck|light utility|off-road)|reconnaissance vehicle|\bmrap\b|amphibious vehicle/i, "Armoured fighting vehicles by country|Military vehicles by country|Armoured cars|Infantry fighting vehicles|Armoured personnel carriers|Half-tracks|Military trucks"],
  ["artillery", "Topçu sistemi", /howitzer|field gun|artillery|\bmortar\b|rocket launcher|cannon|anti-tank gun|self-propelled gun|mountain gun|naval gun|siege gun|coastal gun|autocannon/i, "Artillery by country|Howitzers|Field artillery|Mortars|Self-propelled artillery|Anti-tank guns|Naval guns|Autocannon"],
  ["missile-defense", "Füze / savunma sistemi", /missile|anti-aircraft|air[ -]defen[cs]e|\bradar\b|close-in weapon/i, "Missiles by country|Surface-to-air missiles|Anti-aircraft guns|Military radars"]
];
const SHIPS = [["naval-systems", "Savaş gemisi", /\b(battleship|battlecruiser|cruiser|destroyer|frigate|submarine|aircraft carrier|corvette)\b/i, "Battleships by country|Cruisers by country|Destroyers by country|Frigates by country|Submarines by country|Aircraft carriers by country|Corvettes by country"]];
const COUNTRIES = [["south korean?", "Güney Kore"], ["north korean?", "Kuzey Kore"], ["south african?", "Güney Afrika"], ["new zealand", "Yeni Zelanda"], ["west german|east german|german|germany", "Almanya"], ["american|united states|u\\.s\\.|us (navy|army|air force)", "ABD"], ["british|english|royal navy|united kingdom", "Birleşik Krallık"], ["soviet", "SSCB"], ["russian?", "Rusya"], ["chinese|china", "Çin"], ["french|france", "Fransa"], ["italian|italy", "İtalya"], ["swedish|sweden", "İsveç"], ["swiss|switzerland", "İsviçre"], ["austrian?", "Avusturya"], ["belgian|belgium", "Belçika"], ["spanish|spain", "İspanya"], ["polish|poland", "Polonya"], ["czechoslovak(ian|ia)?", "Çekoslovakya"], ["czech", "Çekya"], ["slovak(ian|ia)?", "Slovakya"], ["hungarian|hungary", "Macaristan"], ["finnish|finland", "Finlandiya"], ["dutch|netherlands", "Hollanda"], ["danish|denmark", "Danimarka"], ["israeli?", "İsrail"], ["iranian|iran", "İran"], ["turkish|turkey|türkiye", "Türkiye"], ["japan(ese)?", "Japonya"], ["indian|india", "Hindistan"], ["pakistani?", "Pakistan"], ["canadian|canada", "Kanada"], ["australian?", "Avustralya"], ["brazil(ian)?", "Brezilya"], ["argentin(e|a|ian)", "Arjantin"], ["mexican|mexico", "Meksika"], ["colombian?", "Kolombiya"], ["cuban?", "Küba"], ["egyptian|egypt", "Mısır"], ["emirati|united arab emirates", "BAE"], ["singapor(e|ean)", "Singapur"], ["indonesian?", "Endonezya"], ["burmese|myanmar", "Myanmar"], ["ukrain(e|ian)", "Ukrayna"], ["bulgarian?", "Bulgaristan"], ["romanian?", "Romanya"], ["serbian?", "Sırbistan"], ["yugoslav(ia|ian)?", "Yugoslavya"], ["croatian?", "Hırvatistan"], ["greek|greece", "Yunanistan"], ["portuguese|portugal", "Portekiz"], ["norwegian|norway", "Norveç"], ["kazakh(stani)?", "Kazakistan"], ["azerbaijani?", "Azerbaycan"]]
  .map(([p, name]) => [new RegExp(`(?<![a-z])(${p})(?![a-z])`, "i"), name]);
const NOT = /manufacturer|company|\blist of\b|battle of|operation|museum|video game|fictional|squadron|regiment|brigade|battalion|air base|airport|\bengine\b|cartridge|ammunition|\bsoldier|officer|engineer|designer|\bborn\b|programme|disambiguation|model kit|toy/i;
// Başlığı olay, program ya da liste olan madde sistem değildir.
const EVENT = /incursion|incidents?\b|sightings|programme|program$|designation system|registration mark|operators and variants|combat history|^tanks (of|in) /i;
const BAD_IMAGE = /logo|patch|insignia|emblem|badge|\bmap\b|diagram|drawing|silhouette|seal of|flag of|roundel|\.svg$/i;
const SKIP_CATEGORY = /people|operators|units|battles|manufacturers|compan|films|games|museum|accidents|incidents|fictional|engines|ammunition|cartridges|squadron|designers|culture|stubs? by/i;

const countries = text => COUNTRIES.filter(([re]) => re.test(text)).map(c => c[1]).slice(0, 3);

module.exports = async function importSystems(known, curated) {
  // Önceki yayında bulunanlar hazır gelir.
  const items = new Map(), pending = new Map(), visited = new Set(), count = { ...curated };
  const room = cat => (count[cat] || 0) < CAP;
  const add = x => { if (!items.has(x.wiki) && room(x.cat)) { items.set(x.wiki, x); count[x.cat] = (count[x.cat] || 0) + 1; } };
  // Gemi sınıfları tek tek gemilerden önce yer alır.
  Object.values(known).filter(x => x.cat).sort((a, b) => (a.role === "Savaş gemisi") - (b.role === "Savaş gemisi")).forEach(add);
  const cached = items.size;
  // Katalog donduruldu: tarama yalnızca yeni bir tur istendiğinde ya da önceki yayın okunamazsa çalışır.
  if (cached && (known["#tarama"] || {}).round === ROUND) return { list: [...items.values()], report: { categories: 0, items: cached, cached, errors: 0 } };
  let queue = [], errors = 0, deadline;

  async function pages(job) {
    const found = new Map();
    let next = {};
    do {
      const data = await api(WIKI, { generator: "categorymembers", gcmtitle: job.name, gcmtype: "page", gcmnamespace: 0, gcmlimit: 50, prop: "description|pageimages|pageprops", ppprop: "wikibase_item", piprop: "thumbnail|name", pilicense: "free", pithumbsize: 960, pilimit: 50, ...next });
      for (const p of Object.values((data.query || {}).pages || {})) found.set(p.title, { ...found.get(p.title), ...p });
      next = data.continue;
    } while (next && Date.now() < deadline);
    for (const p of found.values()) {
      const desc = p.description || "";
      if (!room(job.cat) || (known[p.title] || {}).old || /\b1[4-8]\d\d\b/.test(desc) || items.has(p.title) || pending.has(p.title) || !p.thumbnail || BAD_IMAGE.test(p.pageimage)) continue;
      if (!job.match.test(desc) || NOT.test(desc) || EVENT.test(p.title) || /^list of/i.test(p.title)) continue;
      // Ülke maddenin tanımından, yoksa kategori adından ("German fighter aircraft") alınır.
      const from = countries(desc), origin = from.length ? from : countries(job.name);
      const item = { cat: job.cat, role: job.role, wiki: p.title, name: p.title.replace(/\s*\([^)]*\)$/, "").replace(/-class (.+)$/, " sınıfı ($1)"), country: origin.join(" / "), qid: (p.pageprops || {}).wikibase_item,
        thumb: { src: p.thumbnail.source, file: "File:" + p.pageimage, page: "https://commons.wikimedia.org/wiki/File:" + encodeURIComponent(p.pageimage), by: "", license: "" } };
      // Ülkesi metinde yazmayanlar sonra Wikidata'dan sorulur.
      if (origin.length) add(item); else if (item.qid) pending.set(p.title, item);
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

  // Genişlik öncelikli; aynı derinlikte sıra karıştırılır ki her yayın farklı kategorileri de görsün.
  async function crawl(sources, minutes) {
    deadline = Date.now() + minutes * 60e3;
    queue = sources.flatMap(([cat, role, match, roots]) => roots.split("|").map(name => ({ name: "Category:" + name, depth: 0, cat, role, match })));
    let busy = 0;
    await Promise.all(Array.from({ length: WORKERS }, async () => {
      while ((queue.length || busy) && Date.now() < deadline && errors < 200) {
        // Sıradaki iş, o anda en az sistemi olan kategoriden seçilir.
        queue = queue.filter(j => room(j.cat));
        const rank = j => (count[j.cat] || 0) * 10 + j.depth;
        const low = Math.min(...queue.map(rank)), same = queue.filter(j => rank(j) === low);
        const job = same[Math.floor(Math.random() * same.length)];
        if (!job) { await sleep(50); continue; }
        queue.splice(queue.indexOf(job), 1);
        if (visited.has(job.name)) continue;
        visited.add(job.name);
        busy++;
        try { await subcategories(job); await pages(job); } catch (e) { errors++; }
        busy--;
      }
    }));
  }
  const started = Date.now();
  await crawl(SOURCES, MINUTES - 2);
  await crawl(SHIPS, MINUTES - (Date.now() - started) / 60e3);

  const waiting = [...pending.values()], facts = await claims(waiting.map(x => x.qid));
  const origin = x => ["P495", "P17", "P8047"].flatMap(p => values(facts.get(x.qid) || {}, p).map(v => v.id)).filter(Boolean);
  const names = await labels(waiting.flatMap(origin), "en");
  for (const x of waiting) {
    const found = [...new Set(origin(x).flatMap(id => countries(names.get(id) || "")))].slice(0, 3);
    if (found.length) add({ ...x, country: found.join(" / ") });
  }
  const report = { categories: visited.size, items: items.size, cached, errors };
  console.log("Kategori taraması:", JSON.stringify(report));
  return { list: [...items.values()], report };
};
module.exports.ROUND = ROUND;
