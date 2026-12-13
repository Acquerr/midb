// Kullanan ülkeler: Wikipedia "Operators/Users" bölümü, gerekirse ayrı kullanıcı listesi maddesi.
const SECTION = /^(current and former |current )?(military )?(operators?|users?)\b/i;
const FORMER = /former|retired|past/i;
const SKIP = /potential|possible|future|failed|evaluat|cancel|bid|rejected|civil|non-military/i;

const headingOf = node => node.matches("h2, h3, h4, h5") ? node : node.matches(".mw-heading") ? node.querySelector("h2, h3, h4, h5") : null;
// Bir satırın başındaki ülke adını bulur ("Turkey – 100 units" → Türkiye).
function countryIn(node) {
  const copy = node.cloneNode(true);
  copy.querySelectorAll("ul, ol, sup, style").forEach(x => x.remove());
  const text = copy.textContent.replace(/\[[^\]]*\]/g, "").replace(/\s+/g, " ").trim();
  if (/\bnot (adopted|purchased|selected)|rejected|cancelled|for (evaluation|testing)/i.test(text)) return "";
  const link = copy.querySelector("a:not(.mw-file-description)");
  return COUNTRY_TR.get(text.split(/[:–—(,]| - /)[0]) || (link ? COUNTRY_TR.get(link.textContent) : "");
}
// all: belgenin tamamı kullanıcı listesiyse (ayrı "List of ... operators" maddesi).
function readOperators(doc, all) {
  const current = new Set(), former = new Set();
  const root = doc.querySelector(".mw-parser-output") || doc.body;
  let level = all ? 1 : 0, state = "current", stateLevel = 9;
  for (const node of root.children) {
    const h = headingOf(node);
    if (h) {
      const depth = Number(h.tagName[1]), title = h.textContent.replace(/\[.*?\]/g, "").trim();
      if (!level || (!all && depth <= level)) {
        level = SECTION.test(title) ? depth : 0;
        state = "current"; stateLevel = 9;
        if (!level) continue;
      }
      if (depth <= stateLevel) { state = "current"; stateLevel = 9; }
      if (SKIP.test(title)) { state = ""; stateLevel = depth; }
      else if (FORMER.test(title)) { state = "former"; stateLevel = depth; }
      const country = COUNTRY_TR.get(title);
      if (country && state) (state === "former" ? former : current).add(country);
      continue;
    }
    if (!level || !state) continue;
    const set = state === "former" ? former : current;
    const items = [...node.querySelectorAll("li")];
    if (node.matches("li")) items.push(node);
    items.forEach(li => { const c = countryIn(li); if (c) set.add(c); });
    node.querySelectorAll("tr").forEach(tr => [...tr.children].slice(0, 2).forEach(cell => { const c = countryIn(cell); if (c) set.add(c); }));
  }
  return { current, former };
}
// Bölüm yalnızca "Main article: List of ... operators" diyorsa o maddenin adı.
function operatorArticle(doc) {
  const link = [...doc.querySelectorAll(".hatnote a[title]")].find(a => /^List of .*(operators|users)$/i.test(a.title) || /^List of operators of /i.test(a.title));
  return link ? link.title : "";
}
