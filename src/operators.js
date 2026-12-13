// Kullanan ülkeler: Wikipedia "Operators/Users" bölümü ve ayrı kullanıcı listesi maddesi.
// Sayfa iç içe bölümlerden oluşsa da başlık ve satırlar belge sırasıyla okunur.
const SECTION = /\b(operators?|users?)\b/i;
const FORMER = /former|retired|past/i;
const SKIP = /potential|possible|future|failed|evaluat|cancel|\bbids?\b|rejected|civil|non-military|police|law enforcement|non-state/i;
const END = /^(see also|references|notes|bibliography|external links|further reading|specifications|accidents|aircraft on display|in popular culture|variants)/i;
const IGNORE = ".navbox, .references, .reflist, .toc, .infobox, .sidebar, .hatnote, .ambox, .gallery, figure";

// Bir satırın ülkesini bulur: bayrak, ülke adı ya da kurum adı ("Turkish Army" → Türkiye).
function countryIn(node) {
  const copy = node.cloneNode(true);
  copy.querySelectorAll("ul, ol, sup, style").forEach(x => x.remove());
  const text = copy.textContent.replace(/\[[^\]]*\]/g, "").replace(/\s+/g, " ").trim();
  if (/\bnot (adopted|purchased|selected)|rejected|cancell?ed order|order (was )?cancell?ed|for (evaluation|testing)|(showed|expressed) interest/i.test(text)) return "";
  const flag = copy.querySelector(".flagicon a[title], .flagicon img[alt]:not([alt=''])");
  const flagged = flag && COUNTRY_TR.get(flag.getAttribute("title") || flag.getAttribute("alt"));
  if (flagged) return flagged;
  const lead = text.split(/[:–—(,]|-\s|\s-/)[0];
  const link = copy.querySelector("a:not(.mw-file-description)");
  return COUNTRY_TR.get(lead) || (link ? COUNTRY_TR.get(link.textContent) : "") || COUNTRY_TR.from(lead);
}
// all: belgenin tamamı kullanıcı listesiyse (ayrı "List of ... operators" maddesi).
function readOperators(doc, all) {
  const current = new Set(), former = new Set();
  let level = all ? 1 : 0, state = "current", stateLevel = 9;
  for (const node of doc.querySelectorAll("h2, h3, h4, h5, dt, li, tr, p")) {
    if (node.closest(IGNORE)) continue;
    if (/^H\d$/.test(node.tagName)) {
      const depth = Number(node.tagName[1]), title = node.textContent.replace(/\[.*?\]/g, "").trim();
      if (depth <= stateLevel) { state = "current"; stateLevel = 9; }
      if (!all && (!level || depth <= level)) {
        level = SECTION.test(title) ? depth : 0;
        if (!level) continue;
      }
      if (depth === 2 && END.test(title)) { state = ""; stateLevel = 2; }
      else if (SKIP.test(title)) { state = ""; stateLevel = depth; }
      else if (FORMER.test(title)) { state = "former"; stateLevel = depth; }
      const country = COUNTRY_TR.get(title);
      if (country && state && level) (state === "former" ? former : current).add(country);
      continue;
    }
    if (!level || !state) continue;
    // Paragraf yalnızca bayraklı ya da kalın yazılmış kısa bir ülke başlığıysa okunur.
    if (node.tagName === "P" && !(node.querySelector(".flagicon, b") && node.textContent.trim().length < 60)) continue;
    const set = state === "former" ? former : current;
    const cells = node.tagName === "TR" ? [...node.children].slice(0, 2) : [node];
    cells.forEach(cell => { const c = countryIn(cell); if (c) set.add(c); });
  }
  return { current, former };
}
// Ayrı kullanıcı listesi maddesinin adı ("List of UH-60 Black Hawk operators").
function operatorArticle(doc) {
  const match = a => /^List of .*(operators|users)$/i.test(a.title) || /^List of operators of /i.test(a.title);
  const link = [...doc.querySelectorAll(".hatnote a[title]")].find(match) || [...doc.querySelectorAll("a[title^='List of']")].filter(a => !a.closest(".navbox")).find(match);
  return link ? link.title : "";
}
