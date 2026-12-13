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
  return { get: name => map.get(key(String(name))) || "" };
})();
