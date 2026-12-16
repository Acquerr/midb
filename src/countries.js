// Ülke bayrakları ve kıtalar. Ortak üretimler ("Almanya / İtalya") her ülkede sayılır.
const CONTINENTS = {
  "Avrupa": { "Almanya": "DE", "Avusturya": "AT", "Belçika": "BE", "Birleşik Krallık": "GB", "Bulgaristan": "BG", "Çekoslovakya": "CZ", "Çekya": "CZ", "Danimarka": "DK", "Finlandiya": "FI", "Fransa": "FR", "Hırvatistan": "HR", "Hollanda": "NL", "İspanya": "ES", "İsveç": "SE", "İsviçre": "CH", "İtalya": "IT", "Macaristan": "HU", "Norveç": "NO", "Polonya": "PL", "Portekiz": "PT", "Romanya": "RO", "Rusya": "RU", "Sırbistan": "RS", "Slovakya": "SK", "SSCB": "SU", "Ukrayna": "UA", "Yugoslavya": "YU", "Yunanistan": "GR" },
  "Asya": { "Azerbaycan": "AZ", "BAE": "AE", "Çin": "CN", "Endonezya": "ID", "Güney Kore": "KR", "Hindistan": "IN", "İran": "IR", "İsrail": "IL", "Japonya": "JP", "Kazakistan": "KZ", "Kuzey Kore": "KP", "Myanmar": "MM", "Pakistan": "PK", "Singapur": "SG", "Türkiye": "TR" },
  "Kuzey Amerika": { "ABD": "US", "Kanada": "CA", "Küba": "CU", "Meksika": "MX" },
  "Güney Amerika": { "Arjantin": "AR", "Brezilya": "BR", "Kolombiya": "CO" },
  "Afrika": { "Güney Afrika": "ZA", "Mısır": "EG" },
  "Okyanusya": { "Avustralya": "AU", "Yeni Zelanda": "NZ" }
};
// Emoji bayrağı olmayan eski devletler basit çizimle gösterilir.
const OLD_FLAGS = {
  SU: '<rect width="36" height="24" fill="#c8102e"/><path d="M9 3l1.2 3.6H14l-3 2.3 1.1 3.6L9 10.3l-3.1 2.2L7 8.9 4 6.6h3.8z" fill="#ffd100"/>',
  YU: '<rect width="36" height="8" fill="#0039a6"/><rect y="8" width="36" height="8" fill="#fff"/><rect y="16" width="36" height="8" fill="#de2110"/><path d="M18 5l1.700 5.1h5.400l-4.300 3.200 1.600 5.200L18 15.400l-4.400 3.100 1.600-5.200-4.300-3.200h5.400z" fill="#de2110" stroke="#ffd100" stroke-width=".8"/>'
};
const Countries = {
  of: s => s.country.split(" / "),
  flag: name => {
    const code = Object.values(CONTINENTS).map(c => c[name]).find(Boolean);
    if (OLD_FLAGS[code]) return `<svg class="flag" viewBox="0 0 36 24" aria-hidden="true">${OLD_FLAGS[code]}</svg>`;
    const emoji = code ? String.fromCodePoint(...[...code].map(c => 127397 + c.charCodeAt(0))) : "🌐";
    return `<span class="flag" aria-hidden="true">${emoji}</span>`;
  },
  continentOf: name => Object.keys(CONTINENTS).find(k => CONTINENTS[k][name]) || "Uluslararası",
  // Ülke başına üretilen ve kullanılan sistem sayıları.
  tally: () => {
    const t = {};
    const at = c => t[c] || (t[c] = { made: 0, used: 0 });
    DB.systems.forEach(s => { Countries.of(s).forEach(c => at(c).made++); [...new Set(s.users || [])].filter(c => !/\d|\b(squadron|brigade|brigades|regiment|battalion|division|command|school|corps|group|wing|fleet|flotilla|guard|police|marines?|air force|army|navy|forces?|service|militia|rebels?|front|movement|unit|base|academy|university|company|team|patrol|detachment|force|defen[cs]e|ministry|gendarmerie|special|airborne|infantry|artillery|helicopter|saaf|rnoaf|raf|usaf)\b/i.test(c)).forEach(c => at(c).used++); });
    // Hiçbir sistem üretmeyen ve kıtası bilinmeyen adlar ülke sayılmaz.
    for (const c of Object.keys(t)) if (!t[c].made && Countries.continentOf(c) === "Uluslararası") delete t[c];
    return t;
  },
  grid: () => {
    const count = {};
    DB.systems.forEach(s => Countries.of(s).forEach(c => count[c] = (count[c] || 0) + 1));
    return [...Object.keys(CONTINENTS), "Uluslararası"].map(k => {
      const list = Object.keys(count).filter(c => Countries.continentOf(c) === k).sort((a, b) => count[b] - count[a] || a.localeCompare(b, "tr"));
      return list.length ? `<h2>${k}</h2><div class="flags">${list.map(c =>
        `<a href="#/ulkeler/${encodeURIComponent(c)}">${Countries.flag(c)}<b>${U.esc(c)}</b><small>${count[c]} sistem</small></a>`).join("")}</div>` : "";
    }).join("");
  }
};
