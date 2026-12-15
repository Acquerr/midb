// Kullanan ülkelerin tam listesi: maddenin kaynak metnindeki "Operators/Users" bölümü ve ayrı kullanıcı listesi maddesi.
const fs = require("fs");
const { api, sleep } = require("./find-images.js");
const { infobox, plain } = require("./infobox.js");
const WIKI = process.env.WIKI_API || "https://en.wikipedia.org/w/api.php";
// Ülke adları tarayıcıdaki ile aynı dosyadan okunur.
const COUNTRY = new Function(fs.readFileSync("src/countries-tr.js", "utf8") + ";return COUNTRY_TR")();

const SECTION = /\b(operators?|users?)\b/i;
const FORMER = /former|retired|past/i;
const SKIP = /potential|possible|future|failed|evaluat|cancel|\bbids?\b|rejected|civil|non-military|police|law enforcement|non-state/i;
const END = /^(see also|references|notes|bibliography|external links|further reading|specifications|accidents|aircraft on display|in popular culture|variants)/i;
const NOT_USED = /\bnot (adopted|purchased|selected)|rejected|cancell?ed order|order (was )?cancell?ed|for (evaluation|testing)|(showed|expressed) interest/i;
// Üç harfli ülke şablonları ({{TUR}}).
const CODES = new Map("AFG:AF ALB:AL DZA:DZ ALG:DZ AGO:AO ANG:AO ARG:AR ARM:AM AUS:AU AUT:AT AZE:AZ BHR:BH BGD:BD BAN:BD BLR:BY BEL:BE BEN:BJ BOL:BO BIH:BA BWA:BW BRA:BR BRN:BN BGR:BG BUL:BG BFA:BF MMR:MM BDI:BI KHM:KH CAM:KH CMR:CM CAN:CA TCD:TD CHL:CL CHI:CL CHN:CN COL:CO COD:CD HRV:HR CRO:HR CUB:CU CYP:CY CZE:CZ DNK:DK DEN:DK DJI:DJ DOM:DO ECU:EC EGY:EG SLV:SV ERI:ER EST:EE ETH:ET FJI:FJ FIN:FI FRA:FR GAB:GA GEO:GE DEU:DE GER:DE GHA:GH GRC:GR GRE:GR GTM:GT GIN:GN HND:HN HUN:HU ISL:IS IND:IN IDN:ID INA:ID IRN:IR IRQ:IQ IRL:IE ISR:IL ITA:IT CIV:CI JAM:JM JPN:JP JOR:JO KAZ:KZ KEN:KE KWT:KW KUW:KW KGZ:KG LAO:LA LVA:LV LAT:LV LBN:LB LIB:LB LBR:LR LBY:LY LTU:LT MKD:MK MDG:MG MWI:MW MYS:MY MAS:MY MLI:ML MLT:MT MRT:MR MEX:MX MDA:MD MNG:MN MNE:ME MAR:MA MOZ:MZ NAM:NA NPL:NP NLD:NL NED:NL NZL:NZ NIC:NI NER:NE NGA:NG PRK:KP NOR:NO OMN:OM PAK:PK PAN:PA PNG:PG PRY:PY PAR:PY PER:PE PHL:PH PHI:PH POL:PL PRT:PT POR:PT QAT:QA ROU:RO ROM:RO RUS:RU RWA:RW SAU:SA KSA:SA SEN:SN SRB:RS SGP:SG SIN:SG SVK:SK SVN:SI SLO:SI SOM:SO ZAF:ZA RSA:ZA KOR:KR SSD:SS ESP:ES LKA:LK SRI:LK SDN:SD SUD:SD SUR:SR SWE:SE CHE:CH SUI:CH SYR:SY TWN:TW TPE:TW TJK:TJ TZA:TZ THA:TH TGO:TG TTO:TT TUN:TN TUR:TR TKM:TM UGA:UG UKR:UA ARE:AE UAE:AE GBR:GB USA:US URY:UY URU:UY UZB:UZ VEN:VE VNM:VN VIE:VN YEM:YE ZMB:ZM ZWE:ZW ZIM:ZW".split(" ").map(p => p.split(":")));
const region = new Intl.DisplayNames(["tr"], { type: "region" });

// Satırın başındaki ülke: bayrak şablonu, bağlantı, düz ad ya da kurum adı.
function countryIn(line) {
  if (NOT_USED.test(line)) return "";
  let text = line.replace(/^[;:*#|!\s]+/, "").replace(/^(?:[a-z-]+\s*=\s*"[^"]*"\s*)+\|\s*/i, "").replace(/'{2,}/g, "").trim();
  const flag = text.match(/^\{\{\s*(?:flag|flagcountry|flagu|flagicon|flagdeco|flag country|navy|army|air force|country data)[ |]\s*([^|}]+)/i) || text.match(/^\{\{\s*([A-Z]{3})\s*[|}]/);
  if (flag) {
    const value = flag[1].trim();
    return COUNTRY.get(value) || (CODES.has(value) ? COUNTRY.canon(region.of(CODES.get(value))) : "");
  }
  text = text.replace(/\{\{[^{}]*\}\}/g, "").replace(/\[\[(?:file|image):[^\]]*\]\]/gi, "").replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, "$1").replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").trim();
  const lead = text.split(/[:–—(,|]|-\s|\s-/)[0].trim();
  return lead ? COUNTRY.get(lead) || COUNTRY.from(lead) : "";
}
// all: maddenin tamamı kullanıcı listesiyse.
function parse(source, all) {
  const current = new Set(), former = new Set(), lists = new Set();
  let level = all ? 1 : 0, state = "current", stateLevel = 9;
  const clean = source.replace(/<!--[\s\S]*?-->/g, "").replace(/<ref[^>]*\/>/gi, "").replace(/<ref[\s\S]*?<\/ref>/gi, "");
  for (const raw of clean.split("\n")) {
    const line = raw.trim(), heading = line.match(/^(={2,5})\s*(.*?)\s*\1$/);
    if (heading) {
      const depth = heading[1].length, title = heading[2];
      if (depth <= stateLevel) { state = "current"; stateLevel = 9; }
      if (!all && (!level || depth <= level)) {
        level = SECTION.test(title) ? depth : 0;
        if (!level) continue;
      }
      if (depth === 2 && END.test(title)) { state = ""; stateLevel = 2; }
      else if (SKIP.test(title)) { state = ""; stateLevel = depth; }
      else if (FORMER.test(title)) { state = "former"; stateLevel = depth; }
      const country = countryIn(title);
      if (country && state && level) (state === "former" ? former : current).add(country);
      continue;
    }
    if (!level) continue;
    // Ayrı kullanıcı maddesi: "List of X operators" ya da "X operators and variants" gibi başlıklar.
    for (const m of line.matchAll(/\[\[\s*([^\]|#]*?\b(?:operators|users)\b[^\]|#]*)\s*[\]|]/gi)) if (!/^(file|image|category):/i.test(m[1])) lists.add(m[1].trim());
    for (const m of line.matchAll(/\{\{\s*(?:main|see also|further)\s*\|\s*([^}]*)/gi)) for (const t of m[1].split("|")) if (/\b(operators|users)\b/i.test(t) && !t.includes("=")) lists.add(t.trim());
    if (!state || !/^([;:*#|!']|\{\{\s*(flag|[A-Z]{3}\b)|\[\[)/i.test(line)) continue;
    const country = countryIn(line);
    if (country) (state === "former" ? former : current).add(country);
  }
  return { current, former, lists };
}
// Maddelerin kaynak metni { istenen başlık → metin }; yanıt büyükse API parça parça döndürür.
async function sources(titles, deadline) {
  const result = new Map();
  let at = 0;
  await Promise.all(Array.from({ length: 3 }, async () => {
    while (at < titles.length && Date.now() < deadline) {
      const part = titles.slice(at, at += 30), found = new Map(), moved = new Map();
      try {
        let next = {};
        do {
          const q = await api(WIKI, { redirects: 1, titles: part.join("|"), prop: "revisions", rvprop: "content", rvslots: "main", ...next });
          [...((q.query || {}).normalized || []), ...((q.query || {}).redirects || [])].forEach(x => moved.set(x.from, x.to));
          for (const p of Object.values((q.query || {}).pages || {})) {
            const text = p.revisions && ((p.revisions[0].slots || {}).main || {})["*"];
            if (text) found.set(p.title, text);
          }
          next = q.continue;
        } while (next);
      } catch (e) { /* bu paket sonraki yayında tamamlanır */ }
      for (const asked of part) {
        let title = asked;
        for (let n = 0; n < 3 && moved.has(title); n++) title = moved.get(title);
        if (found.has(title)) result.set(asked, found.get(title));
      }
      await sleep(100);
    }
  }));
  return result;
}
// Her sisteme s.ops (güncel kullanıcılar) ve s.box (bilgi kutusu) yazar; bulunamazsa boş dizi, indirilemezse dokunmaz.
async function findOperators(systems, minutes = 4) {
  const deadline = Date.now() + minutes * 60e3, title = s => s.wiki.replace(/_/g, " ");
  const pages = await sources([...new Set(systems.map(title))], deadline);
  const parsed = new Map([...pages].map(([t, text]) => [t, parse(text)]));
  const lists = await sources([...new Set([...parsed.values()].flatMap(p => [...p.lists]))], deadline + 60e3);
  let filled = 0;
  for (const s of systems) {
    const page = parsed.get(title(s));
    if (!page || [...page.lists].some(t => !lists.has(t) && Date.now() >= deadline)) continue;
    for (const t of page.lists) if (lists.has(t)) {
      // Varyant maddeleri yalnızca "Operators" bölümlerinden okunur; tamamı kullanıcı listesi sayılmaz.
      const more = parse(lists.get(t), !/variants/i.test(t));
      more.current.forEach(c => page.current.add(c));
    }
    // Bilgi kutusundaki kullanıcılar (used_by) listeye eklenir.
    const text = pages.get(title(s)), used = (text.match(/\|\s*(?:operators|used_by|primary_user|primary user|more_users|more users)\s*=([\s\S]*?)(?=\n\s*\||\n\}\})/gi) || []).join("\n");
    used.split(/\n|<br\s*\/?>|\*|\|(?=\s*\{\{)/i).forEach(line => { const c = countryIn(line.replace(/^[^=]*=\s*(?=\{\{|\[\[|[A-Z])/, "")); if (c) page.current.add(c); });
    s.box = infobox(text);
    s.ops = [...page.current];
    if (s.ops.length) filled++;
  }
  console.log(`Kullanıcı ülkeler: ${pages.size} madde okundu, ${filled} sistemde liste bulundu.`);
}
module.exports = { findOperators, parse };
