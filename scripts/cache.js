// Önceki yayının bulduklarını yeniden kullanır: her yayın yalnızca yeni maddeleri indirir, sayı birikir.
// Sunucudaki dosya sınırı (25 MB) aşılmasın diye kayıt parçalara bölünür.
const fs = require("fs");
const BASE = process.env.CACHE_URL || "https://midb.aberattascii.workers.dev/cache";
const VERSION = 1, PART = 4000;
const get = async url => {
  const res = await fetch(url, { signal: AbortSignal.timeout(60000) });
  return res.ok ? res.json() : null;
};

exports.load = async () => {
  try {
    const head = await get(BASE + ".json");
    if (!head || head.v !== VERSION) return {};
    const parts = await Promise.all(Array.from({ length: head.parts }, (_, i) => get(`${BASE}-${i}.json`)));
    return Object.assign({}, ...parts);
  } catch (e) { return {}; /* ilk yayın ya da site kapalı: baştan toplanır */ }
};
exports.save = (dir, items) => {
  const all = Object.entries(items), parts = Math.ceil(all.length / PART);
  for (let i = 0; i < parts; i++) fs.writeFileSync(`${dir}/cache-${i}.json`, JSON.stringify(Object.fromEntries(all.slice(i * PART, (i + 1) * PART))));
  fs.writeFileSync(`${dir}/cache.json`, JSON.stringify({ v: VERSION, parts }));
};
