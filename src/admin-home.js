// Özet sekmesi (yayın durumu, sayılar, grafikler) ve Ayarlar sekmesi.
function chart(el, rows) {
  const max = Math.max(1, ...rows.map(r => r[1]));
  el.innerHTML = rows.map(([label, n]) => `<div class="bar"><span>${esc(label)}</span><i></i><span>${n}</span></div>`).join("") || '<p class="muted">Henüz veri yok.</p>';
  el.querySelectorAll("i").forEach((bar, k) => bar.style.width = rows[k][1] / max * 100 + "%");
}
const tally = list => Object.entries(list.reduce((sum, key) => (sum[key] = (sum[key] || 0) + 1, sum), {})).sort((a, b) => b[1] - a[1]);
const kpis = (el, rows) => el.innerHTML = rows.map(([label, n]) => `<div><b>${esc(n)}</b><span>${esc(label)}</span></div>`).join("");

const views = {}; // sistem kimliği → son 30 günde görüntülenme
let deployTimer;
async function deployStatus() {
  clearTimeout(deployTimer);
  const box = $("deploy");
  try {
    const commits = await github(REPO + "/commits?per_page=5");
    const url = REPO + "/commits/" + commits[0].sha + "/check-runs";
    // Bazı anahtarlar bu bilgiyi okuyamaz; depo herkese açık olduğu için anahtarsız da sorulabilir.
    const checks = await github(url).catch(() => fetch(url).then(r => r.ok ? r.json() : { check_runs: [] }));
    const run = checks.check_runs[0];
    const [text, tone] = !run || run.status !== "completed" ? ["Yayınlanıyor…", "run"] : run.conclusion === "success" ? ["Site güncel", "ok"] : ["Son yayın başarısız, eski site açık", "bad"];
    box.className = "status " + tone;
    box.innerHTML = `<b>${text}</b><ul>${commits.map(c => `<li><span>${esc(c.commit.message.split("\n")[0])}</span><span>${esc(new Date(c.commit.committer.date).toLocaleString("tr", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }))}</span></li>`).join("")}</ul>`;
    // Yayın sürerken kendiliğinden yenilenir.
    if (tone === "run") deployTimer = setTimeout(deployStatus, 20000);
  } catch (e) {
    box.className = "status bad";
    box.innerHTML = `<b>Yayın durumu alınamadı</b><p class="muted">${esc(e.message)}</p>`;
  }
}

function contentStats() {
  const all = allSystems(), live = all.filter(s => statusOf(s)[0] === "Yayında");
  kpis($("stats"), [["Yayında", live.length], ["Gizli", all.filter(s => s.hidden).length], ["Öne çıkan", all.filter(s => s.featured).length], ["Arama hatası", site.stats.errors || 0]]);
  const names = Object.fromEntries(site.categories.map(c => [c.id, c.name]));
  chart($("byCategory"), tally(live.map(s => names[s.category] || s.category)));
  chart($("byCountry"), tally(live.flatMap(s => s.country.split(" / "))).slice(0, 10));
  const changed = all.filter(s => s.changed).length;
  $("mineCount").textContent = changed ? changed + " sistem" : "Henüz yok";
}
async function visitorStats() {
  try {
    const res = await fetch("/api/stats", { cache: "no-store", headers: token ? { authorization: "Bearer " + token } : {} });
    if (!res.ok) throw new Error(res.status);
    const v = await res.json();
    kpis($("visits"), [["Bugün", v.today.visits], ["7 gün", v.week.visits], ["30 gün", v.month.visits], ["Toplam", v.total.visits]]);
    const days = [...v.days].sort((a, b) => a.day.localeCompare(b.day)).slice(-14), max = Math.max(1, ...days.map(d => d.views));
    $("days").innerHTML = days.map(d => `<div><span>${d.views}</span><i></i><span>${esc(d.day.slice(8))}</span></div>`).join("");
    $("days").querySelectorAll("i").forEach((bar, k) => bar.style.height = days[k].views / max * 75 + "%");
    audience = v.audience || {};
    audienceStats();
    $("visitNote").textContent = `Toplam ${v.total.views} sayfa görüntüleme. Sütunlar günlük görüntüleme. Giriş yaptığın cihaz sayılmaz.`;
    const title = path => path === "/" ? "Ana sayfa" : (site.systems.find(s => "/sistem-" + s.id === path) || { name: path }).name;
    v.pages.forEach(p => views[p.path.replace("/sistem-", "")] = p.views);
    list();
    chart($("pages"), v.pages.slice(0, 10).map(p => [title(p.path), p.views]));
  } catch (e) {
    $("visitNote").textContent = "Ziyaret sayacı yanıt vermiyor (" + e.message + ").";
  }
}

// Günlük, haftalık ve aylık ziyaretler: cihaz, kıta, ülke, sistem, tarayıcı ve geliş kaynağı.
const CONTINENTS = { AF: "Afrika", AN: "Antarktika", AS: "Asya", EU: "Avrupa", NA: "Kuzey Amerika", OC: "Okyanusya", SA: "Güney Amerika" };
let audience = {}, period = "week";
const PERIODS = { day: "bugün", week: "son 7 gün", month: "son 30 gün" };
function audienceStats() {
  const data = audience[period] || (audience.kind ? audience : {});
  document.querySelectorAll("#period button").forEach(b => b.classList.toggle("on", b.dataset.p === period));
  const sub = $("periodNote"); if (sub) sub.textContent = "Döküm: " + PERIODS[period] + ".";
  const region = new Intl.DisplayNames(["tr"], { type: "region" });
  const country = code => { try { return code === "XX" || code === "T1" ? "Bilinmiyor" : code === "US" ? "ABD" : region.of(code); } catch (e) { return "Bilinmiyor"; } };
  const show = (id, kind, name = k => k) => {
    const rows = (data && data[kind]) || [], total = rows.reduce((sum, r) => sum + r[1], 0);
    chart($(id), rows.slice(0, 12).map(([key, n]) => [`${name(key)} %${Math.round(n / total * 100)}`, n]));
  };
  show("byDevice", "device");
  show("byContinent", "continent", k => CONTINENTS[k] || "Bilinmiyor");
  show("byVisitorCountry", "country", country);
  show("byOs", "os");
  show("byBrowser", "browser");
  show("byFrom", "from");
}

function notePreview() {
  const text = $("announcement").value.trim();
  $("noticePreview").textContent = text;
  $("noticePreview").hidden = !text;
}
$("announcement").oninput = notePreview;
$("announce").onsubmit = e => {
  e.preventDefault();
  const announcement = $("announcement").value.trim();
  save(d => d.settings = { ...d.settings, announcement }, "Panel: duyuru güncellendi");
};
// Günün seçkisi: tek tıkla rastgele; ertesi gün kendiliğinden otomatiğe döner.
async function setDaily(seed) {
  const note = $("dailyNote");
  try {
    const res = await fetch("/api/daily", { method: "POST", headers: { authorization: "Bearer " + token }, body: JSON.stringify({ seed }) });
    if (!res.ok) throw new Error(res.status);
    note.textContent = seed ? "Değişti. Ana sayfayı açıp yenile." : "Otomatiğe döndü.";
    toast(seed ? "Günün sistemi değişti" : "Otomatik seçkiye dönüldü");
  } catch (e) { toast("Değiştirilemedi: " + e.message); }
}
$("shuffleDaily").onclick = () => setDaily(1 + Math.floor(Math.random() * 2 ** 30));
$("resetDaily").onclick = () => setDaily(null);
$("rebuild").onclick = () => {
  if (confirm("Site yeniden derlensin mi?")) save(d => d.rebuild = new Date().toISOString(), "Panel: yeniden yayınla");
};
$("backup").onclick = () => download("midb-degisiklikler.json", JSON.stringify(edits, null, 1), "application/json");
$("restore").onclick = () => $("file").click();
$("file").onchange = async () => {
  const file = $("file").files[0];
  $("file").value = "";
  if (!file) return;
  let data;
  try {
    data = JSON.parse(await file.text());
    const object = v => v && typeof v === "object" && !Array.isArray(v);
    if (!object(data) || !object(data.systems) || !Object.values(data.systems).every(object) || !Array.isArray(data.added) || !data.added.every(object)) throw 0;
  } catch (e) { return toast("Bu dosya bir panel yedeği değil."); }
  if (confirm(`Yedekte ${Object.keys(data.systems).length} düzenleme ve ${data.added.length} yeni sistem var. Mevcut değişikliklerin yerine geçsin mi?`))
    save(d => Object.assign(d, { systems: data.systems, added: data.added, settings: data.settings || {} }), "Panel: yedekten geri yüklendi");
};
$("csv").onclick = () => {
  // Formül gibi başlayan hücreler metin olarak yazılır.
  const cell = v => `"${String(v ?? "").replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
  const names = Object.fromEntries(site.categories.map(c => [c.id, c.name]));
  const rows = [["Ad", "Ülke", "Yıl", "Üretici", "Kategori", "Durum"], ...allSystems().map(s => [s.name, s.country, s.year, s.maker, names[s.category] || s.category, statusOf(s)[0]])];
  download("midb-sistemler.csv", "﻿" + rows.map(r => r.map(cell).join(";")).join("\r\n"), "text/csv");
};

function refresh() {
  contentStats();
  list();
}
async function loadPanel() {
  $("announcement").value = (edits.settings || {}).announcement || "";
  notePreview();
  deployStatus();
  try {
    const res = await fetch("/admin.json", { cache: "no-store" });
    if (!res.ok) throw new Error(res.status);
    site = await res.json();
    $("category").innerHTML = '<option value="">Tüm kategoriler</option>' + site.categories.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join("");
    const c = site.stats.crawl;
    $("built").textContent = "Son derleme: " + new Date(site.stats.built).toLocaleString("tr") + "." + (c ? ` Tarama: ${c.categories} kategori, ${c.items} toplu madde (${c.cached} önceki yayından), ${c.errors} hata.` : "") + (site.stats.audit ? ` Denetim: ${site.stats.audit.fixed} metin düzeltildi, ${site.stats.audit.wrongPhoto} yanlış fotoğraf, ${site.stats.audit.duplicates} yinelenen kayıt çıkarıldı.` : "");
  } catch (e) {
    $("built").textContent = "Sistem listesi okunamadı (" + e.message + "). Sayfayı yenile.";
  }
  refresh();
  visitorStats();
  reportList();
}

document.querySelectorAll("#period button").forEach(b => b.onclick = () => { period = b.dataset.p; audienceStats(); });
