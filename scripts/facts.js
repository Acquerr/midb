// data/facts.txt: ad|yıl|yıl etiketi|üretici|kaynak adresi. Boş alan olduğu gibi kalır.
module.exports = function applyFacts(systems, text, edits) {
  const facts = new Map(text.split("\n").filter(l => l && !l.startsWith("#")).map(l => { const [name, ...rest] = l.split("|"); return [name, rest]; }));
  let applied = 0;
  for (const s of systems) {
    const fact = facts.get(s.name);
    if (!fact) continue;
    const [year, label, maker, source] = fact, own = edits[s.id] || {};
    if (year && !own.year) Object.assign(s, { year: Number(year), yearLabel: label || s.yearLabel });
    if (maker && !own.maker) s.maker = maker;
    if (source && !s.sources.includes(source)) s.sources = [...s.sources, source];
    applied++;
  }
  return applied;
};
