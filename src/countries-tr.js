// İngilizce ülke adlarını Türkçeye çevirir (tarayıcının kendi ülke listesinden).
const COUNTRY_TR = (() => {
  const en = new Intl.DisplayNames(["en"], { type: "region" }), tr = new Intl.DisplayNames(["tr"], { type: "region" });
  const map = new Map(), key = t => t.toLowerCase().replace(/&/g, "and").replace(/^the /, "").trim();
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  for (const a of A) for (const b of A) {
    const code = a + b;
    if (["ZZ", "XA", "XB", "EU", "EZ", "UN", "QO"].includes(code)) continue;
    const name = en.of(code);
    if (name !== code) map.set(key(name), tr.of(code));
  }
  const extra = { "united states of america": "ABD", "usa": "ABD", "uk": "Birleşik Krallık", "turkey": "Türkiye", "türkiye": "Türkiye", "czech republic": "Çekya", "russian federation": "Rusya", "soviet union": "SSCB", "ussr": "SSCB", "yugoslavia": "Yugoslavya", "czechoslovakia": "Çekoslovakya", "east germany": "Doğu Almanya", "west germany": "Batı Almanya", "nazi germany": "Almanya", "north vietnam": "Kuzey Vietnam", "south vietnam": "Güney Vietnam", "republic of china": "Tayvan", "burma": "Myanmar", "myanmar": "Myanmar", "ivory coast": "Fildişi Sahili", "uae": "Birleşik Arap Emirlikleri", "bosnia and herzegovina": "Bosna-Hersek", "democratic republic of the congo": "Kongo Demokratik Cumhuriyeti", "republic of the congo": "Kongo Cumhuriyeti", "east timor": "Doğu Timor", "cape verde": "Cape Verde", "swaziland": "Esvatini", "north macedonia": "Kuzey Makedonya", "rhodesia": "Rodezya" };
  Object.entries(extra).forEach(([k, v]) => map.set(k, v));
  // Aynı ülke tek adla yazılır.
  const CANON = { [tr.of("US")]: "ABD", "Sovyetler Birliği": "SSCB", [tr.of("AE")]: "BAE" };
  const canon = name => CANON[name] || name;
  // Kullanıcı satırlarındaki milliyet sıfatları ("Turkish Army" → Türkiye).
  const adjectives = "afghan:AF albanian:AL algerian:DZ american:US angolan:AO argentine:AR argentinian:AR armenian:AM australian:AU austrian:AT azerbaijani:AZ bahraini:BH bangladeshi:BD belarusian:BY belgian:BE beninese:BJ bolivian:BO bosnian:BA botswana:BW brazilian:BR british:GB bruneian:BN bulgarian:BG burkinabe:BF burmese:MM burundian:BI cambodian:KH cameroonian:CM canadian:CA chadian:TD chilean:CL chinese:CN colombian:CO congolese:CD croatian:HR cuban:CU cypriot:CY czech:CZ danish:DK djiboutian:DJ dominican:DO dutch:NL ecuadorian:EC ecuadorean:EC egyptian:EG emirati:AE eritrean:ER estonian:EE ethiopian:ET fijian:FJ filipino:PH finnish:FI french:FR gabonese:GA georgian:GE german:DE ghanaian:GH greek:GR guatemalan:GT guinean:GN guyanese:GY haitian:HT hellenic:GR honduran:HN hungarian:HU icelandic:IS indian:IN indonesian:ID iranian:IR iraqi:IQ irish:IE israeli:IL italian:IT ivorian:CI jamaican:JM japanese:JP jordanian:JO kazakh:KZ kazakhstani:KZ kenyan:KE kuwaiti:KW kyrgyz:KG lao:LA laotian:LA latvian:LV lebanese:LB liberian:LR libyan:LY lithuanian:LT macedonian:MK malagasy:MG malawian:MW malaysian:MY malian:ML maltese:MT mauritanian:MR mauritian:MU mexican:MX moldovan:MD mongolian:MN montenegrin:ME moroccan:MA mozambican:MZ namibian:NA nepalese:NP nepali:NP nicaraguan:NI nigerian:NG nigerien:NE norwegian:NO omani:OM pakistani:PK panamanian:PA paraguayan:PY peruvian:PE philippine:PH polish:PL portuguese:PT qatari:QA romanian:RO russian:RU rwandan:RW saudi:SA senegalese:SN serbian:RS singaporean:SG slovak:SK slovenian:SI somali:SO spanish:ES sudanese:SD surinamese:SR swedish:SE swiss:CH syrian:SY taiwanese:TW tajik:TJ tanzanian:TZ thai:TH togolese:TG tunisian:TN turkish:TR turkmen:TM ugandan:UG ukrainian:UA uruguayan:UY uzbek:UZ venezuelan:VE vietnamese:VN yemeni:YE zambian:ZM zimbabwean:ZW";
  const demonym = new Map(adjectives.split(" ").map(p => { const [word, code] = p.split(":"); return [word, tr.of(code)]; }));
  demonym.set("hellenic", tr.of("GR")).set("soviet", "SSCB").set("yugoslav", "Yugoslavya").set("czechoslovak", "Çekoslovakya").set("south korean", tr.of("KR")).set("republic of korea", tr.of("KR")).set("north korean", tr.of("KP")).set("south african", tr.of("ZA")).set("new zealand", tr.of("NZ")).set("saudi arabian", tr.of("SA")).set("sri lankan", tr.of("LK")).set("u.s.", tr.of("US")).set("us", tr.of("US")).set("japan", tr.of("JP"));
  const get = name => canon(map.get(key(String(name))) || "");
  // Kurum adından ülke: "Royal Australian Air Force", "Japan Coast Guard", "Air Force of Zimbabwe".
  const from = text => {
    const words = String(text).trim().replace(/^the /i, "").replace(/^((royal|imperial) )+/i, "").split(/\s+/);
    for (let n = Math.min(4, words.length); n > 0; n--) {
      const head = words.slice(0, n).join(" "), found = get(head) || demonym.get(head.toLowerCase());
      // "US" yalnızca büyük harfle yazıldığında ülkedir; "Georgia National Guard" ABD eyaletidir.
      if (found && !(head.length === 2 && head !== "US") && !(head === "Georgia" && /national guard/i.test(text))) return canon(found);
    }
    const of = String(text).match(/\b(?:forces?|army|navy|guard|government) of (?:the )?(.+)$/i);
    return of ? get(of[1]) : "";
  };
  return { get, from, canon };
})();
