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
    const yest = new Date(Date.now() + 3 * 3600e3 - 864e5).toISOString().slice(0, 10), before = (v.days.find(d => d.day === yest) || { visits: 0 }).visits;
    const peak = [...v.days].sort((a, b) => b.views - a.views)[0];
    $("compare").textContent = `Bugün ${v.today.visits} ziyaret, dün ${before}` + (before ? ` (${v.today.visits >= before ? "+" : "−"}%${Math.round(Math.abs(v.today.visits - before) / before * 100)}).` : ".") + (peak ? ` En yoğun gün: ${peak.day.slice(5).split("-").reverse().join(".")} (${peak.views} görüntüleme).` : "");
    lastVisits = v;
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
let audience = {}, period = "week", lastVisits = null;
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
$("backup").onclick = () => { try { localStorage.setItem("lastBackup", Date.now()); } catch (e) {} backupNote(); download("midb-degisiklikler.json", JSON.stringify(edits, null, 1), "application/json"); };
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

// Bilgi doluluğu: yayındaki sistemlerde alanların dolu olma oranı.
function fillStats() {
  const live = allSystems().filter(s => statusOf(s)[0] === "Yayında");
  const pct = f => [`${f[0]} %${live.length ? Math.round(live.filter(f[1]).length / live.length * 100) : 0}`, live.filter(f[1]).length];
  chart($("fill"), [["Yıl", s => s.year], ["Üretici", s => s.maker], ["Kullanım amacı", s => s.role], ["Menzil", s => s.range], ["Fotoğraf", s => s.img]].map(pct));
}
const baseRefresh = refresh;
refresh = function () { baseRefresh(); fillStats(); };
// Canlı yenileme
let liveTimer = 0;
$("live").onchange = () => {
  clearInterval(liveTimer);
  if ($("live").checked) liveTimer = setInterval(() => { visitorStats(); reportList(); }, 60000);
};
// Tema
$("theme").onclick = () => {
  const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem("theme", next); } catch (e) {}
};
// Ziyaret raporu (CSV)
$("visitsCsv").onclick = () => {
  if (!lastVisits) return toast("Ziyaret verisi henüz yüklenmedi");
  const cell = v => '"' + String(v ?? "").replace(/"/g, '""') + '"', rows = [["Gün", "Görüntüleme", "Ziyaret"], ...lastVisits.days.map(d => [d.day, d.views, d.visits]), [], ["Dönem", "Tür", "Ad", "Adet"]];
  for (const [period, kinds] of Object.entries(lastVisits.audience || {})) for (const [kind, list] of Object.entries(kinds)) for (const [key, n] of list) rows.push([period, kind, key, n]);
  download("midb-ziyaretler.csv", "\ufeff" + rows.map(r => r.map(cell).join(";")).join("\r\n"), "text/csv");
};
// Yapılacaklar (bu cihazda)
try { $("todo").value = localStorage.getItem("todo") || ""; } catch (e) {}
$("todo").oninput = () => { try { localStorage.setItem("todo", $("todo").value); } catch (e) {} };
// Eksik bilgili rastgele bir sistemi düzenlemeye aç
$("randomMissing").onclick = () => {
  const list = allSystems().filter(s => !s.hidden && (!s.year || !s.maker || !s.range));
  if (!list.length) return toast("Eksik bilgili sistem kalmadı");
  openEditor(list[Math.floor(Math.random() * list.length)]);
};

// Yedek hatırlatıcı: 7 günden eski ya da hiç alınmamış yedek için uyarı.
function backupNote() {
  const box = $("backupNote"); let last = 0;
  try { last = Number(localStorage.getItem("lastBackup")) || 0; } catch (e) {}
  const days = last ? Math.floor((Date.now() - last) / 864e5) : null;
  const changed = allSystems().filter(s => s.changed).length;
  box.hidden = !changed || (days !== null && days < 7);
  box.textContent = days === null ? `${changed} değişikliğin yedeği hiç alınmadı. Ayarlar > Yedek indir.` : `Son yedek ${days} gün önce alındı. Ayarlar > Yedek indir.`;
}
// Öncelikli eksikler: en çok bakılan, bilgisi eksik sistemler
function priorityList() {
  const miss = s => [!s.year && "yıl", !s.maker && "üretici", !s.range && "menzil", !s.about && "açıklama"].filter(Boolean);
  const list = allSystems().filter(s => !s.hidden && miss(s).length).sort((a, b) => (views[b.id] || 0) - (views[a.id] || 0) || miss(b).length - miss(a).length).slice(0, 8);
  $("priority").innerHTML = list.map(s => `<button type="button" class="item" data-id="${esc(s.id)}">${s.img ? `<img src="${esc(s.img)}" alt="" loading="lazy">` : "<i></i>"}<span><b>${esc(s.name)}</b><small>Eksik: ${miss(s).join(", ")}${views[s.id] ? ` · ${views[s.id]} görüntülenme` : ""}</small></span></button>`).join("") || '<p class="muted pad">Eksik bilgili sistem yok.</p>';
}
$("priority").onclick = e => {
  const b = e.target.closest("[data-id]"); if (!b) return;
  const s = allSystems().find(x => x.id === b.dataset.id); if (s) openEditor(s);
};
// Kategori doluluğu: yıl ve üretici birlikte dolu olanların oranı
function catFill() {
  const live = allSystems().filter(s => statusOf(s)[0] === "Yayında");
  chart($("catFill"), site.categories.map(c => {
    const l = live.filter(s => s.category === c.id), ok = l.filter(s => s.year && s.maker).length;
    return [`${c.name} %${l.length ? Math.round(ok / l.length * 100) : 0}`, ok];
  }).sort((a, b) => b[1] - a[1]));
}
$("missingCsv").onclick = () => {
  const cell = v => '"' + String(v ?? "").replace(/"/g, '""') + '"';
  const names = Object.fromEntries(site.categories.map(c => [c.id, c.name]));
  const rows = allSystems().filter(s => !s.hidden && (!s.year || !s.maker || !s.range)).map(s => [s.name, names[s.category] || s.category, s.country, s.year ? "" : "yıl", s.maker ? "" : "üretici", s.range ? "" : "menzil", views[s.id] || 0]);
  download("midb-eksik-bilgiler.csv", "\ufeff" + [["Ad", "Kategori", "Ülke", "Eksik 1", "Eksik 2", "Eksik 3", "Görüntülenme"], ...rows].map(r => r.map(cell).join(";")).join("\r\n"), "text/csv");
};
const refresh2 = refresh;
refresh = function () { refresh2(); priorityList(); catFill(); backupNote(); };

// Hızlı ara: Özet'ten Sistemler sekmesine geçer
$("quick").onkeydown = e => {
  if (e.key !== "Enter") return;
  $("find").value = $("quick").value; tab("systems"); $("find").dispatchEvent(new Event("input"));
};
// Son değişikliklerim
function mineList() {
  const list = allSystems().filter(s => s.changed).slice(-5).reverse();
  $("mineList").innerHTML = list.map(s => `<button type="button" class="item" data-id="${esc(s.id)}">${s.img ? `<img src="${esc(s.img)}" alt="" loading="lazy">` : "<i></i>"}<span><b>${esc(s.name)}</b><small>${esc(statusOf(s)[0])}</small></span></button>`).join("") || '<p class="muted pad">Henüz değişiklik yapmadın.</p>';
}
$("mineList").onclick = e => { const b = e.target.closest("[data-id]"); const s = b && allSystems().find(x => x.id === b.dataset.id); if (s) openEditor(s); };
// Duyuru şablonları
$("presets").onclick = e => { const b = e.target.closest("[data-t]"); if (!b) return; $("announcement").value = b.dataset.t; notePreview(); };
const refresh3 = refresh;
refresh = function () { refresh3(); mineList(); };
