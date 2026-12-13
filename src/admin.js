// Yönetim paneli: değişiklikler GitHub API ile data/edits.json dosyasına yazılır; Cloudflare siteyi yeniden yayınlar.
const REPO = "https://api.github.com/repos/Acquerr/midb";
const FILE = REPO + "/contents/data/edits.json";
const $ = id => document.getElementById(id);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
let token = "", password = "", site = { systems: [], categories: [], stats: {} }, edits = { systems: {}, added: [] };

// Şifreyle girişte istekler sitenin kendi sunucusundan geçer; GitHub anahtarı tarayıcıya gelmez.
async function github(url, options = {}) {
  const headers = { accept: "application/vnd.github+json" };
  if (password) { url = url.replace(REPO, "/api/gh"); headers["x-admin-key"] = encodeURIComponent(password); }
  else if (token) headers.authorization = "Bearer " + token;
  const res = await fetch(url, { ...options, headers, cache: "no-store" });
  if (!res.ok) {
    const reason = password ? (await res.json().catch(() => ({}))).error : "";
    throw Object.assign(new Error(reason || "GitHub " + res.status), { status: res.status });
  }
  return res.json();
}
const encode = text => btoa(Array.from(new TextEncoder().encode(text), b => String.fromCharCode(b)).join(""));
const decode = b64 => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\n/g, "")), c => c.charCodeAt(0)));

async function readEdits() {
  try {
    const file = await github(FILE + "?ref=main");
    const data = JSON.parse(decode(file.content));
    return { sha: file.sha, data: { ...data, systems: data.systems || {}, added: data.added || [] } };
  } catch (e) {
    if (e.status === 404) return { data: { systems: {}, added: [] } };
    throw e;
  }
}
// Kaydetmeden önce dosyanın son halini okur, yalnızca bu değişikliği uygular.
async function save(change, message) {
  $("msg").textContent = "Kaydediliyor…";
  try {
    const { sha, data } = await readEdits();
    change(data);
    await github(FILE, { method: "PUT", body: JSON.stringify({ message, branch: "main", sha, content: encode(JSON.stringify(data, null, 1) + "\n") }) });
    edits = data;
    $("msg").textContent = "Kaydedildi. Site birkaç dakika içinde güncellenir.";
    $("edit").hidden = true;
    list();
    deployStatus();
  } catch (e) {
    $("msg").textContent = "Kaydedilemedi (" + e.message + "). Anahtarın iznini kontrol edip tekrar dene.";
  }
}

async function deployStatus() {
  try {
    const commits = await github(REPO + "/commits?per_page=5");
    const runs = (await github(REPO + "/commits/" + commits[0].sha + "/check-runs")).check_runs;
    const run = runs[0];
    const state = !run ? "Bekliyor" : run.status !== "completed" ? "Yayınlanıyor…" : run.conclusion === "success" ? "Başarılı" : "Başarısız (eski site yayında kalır)";
    $("deploy").innerHTML = `<p><b>Son yayın: ${esc(state)}</b></p>` + commits.map(c =>
      `<p class="muted">${esc(new Date(c.commit.committer.date).toLocaleString("tr"))}: ${esc(c.commit.message.split("\n")[0])}</p>`).join("");
  } catch (e) { $("deploy").textContent = "Yayın durumu alınamadı (" + e.message + ")."; }
}

const all = () => {
  const fresh = edits.added.filter(a => !site.systems.some(s => s.id === a.id)).map(a => ({ ...a, added: true, status: "Yayın bekliyor" }));
  return [...site.systems, ...fresh].map(s => {
    const change = s.added ? edits.added.find(a => a.id === s.id) : edits.systems[s.id];
    return { ...s, ...change, changed: !!change, gone: s.added && !change };
  }).filter(s => !s.gone);
};
function list() {
  const q = $("find").value.trim().toLocaleLowerCase("tr"), f = $("filter").value;
  if (!q && !f) return $("results").innerHTML = "";
  const hits = all().filter(s => s.name.toLocaleLowerCase("tr").includes(q) &&
    (!f || (f === "Değiştirildi" ? s.changed : f === "Elle gizlendi" ? s.hidden : s.status.startsWith(f))));
  $("results").innerHTML = `<p class="muted">${hits.length} sistem${hits.length > 30 ? ", ilk 30 gösteriliyor" : ""}</p><div class="list">${hits.slice(0, 30).map(s =>
    `<button type="button" class="row" data-id="${esc(s.id)}"><b>${esc(s.name)}</b><small>${esc(s.country)}, ${esc(s.hidden ? "Elle gizlendi" : s.status)}</small></button>`).join("")}</div>`;
}

const INPUTS = [["name", "Ad"], ["country", "Ülke (ortak üretim: A / B)"], ["year", "Yıl"], ["maker", "Üretici"], ["role", "Tür / görev"], ["range", "Kamuya açık menzil"], ["about", "Açıklama"], ["wiki", "İngilizce Wikipedia makale adı"], ["source", "Kaynak adresi (https)"], ["img", "Görsel adresi (https, özgür lisanslı)"], ["by", "Görsel sahibi"], ["license", "Görsel lisansı (ör. CC BY-SA 4.0)"], ["page", "Görselin kaynak sayfası (https)"]];
function open(s) {
  const isNew = !s, credit = (s && s.credit) || {};
  const now = s ? { ...s, source: s.source || (s.sources || [])[0], by: s.by ?? credit.by, license: s.license ?? credit.license, page: s.page ?? credit.page } : {};
  const form = $("edit");
  form.innerHTML = `<h3>${isNew ? "Yeni sistem" : esc(s.name)}</h3>
    ${isNew ? `<label>Kategori<select name="category">${site.categories.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join("")}</select></label>` : ""}
    ${now.img ? `<img class="preview" src="${esc(now.img)}" alt="">` : ""}
    ${INPUTS.map(([k, label]) => `<label>${label}${k === "about" ? `<textarea name="${k}" rows="4">${esc(now[k])}</textarea>` : `<input name="${k}" value="${esc(now[k])}">`}</label>`).join("")}
    <label class="check"><input type="checkbox" name="featured" ${now.featured ? "checked" : ""}> Ana sayfada öne çıkar</label>
    <label class="check"><input type="checkbox" name="hidden" ${now.hidden ? "checked" : ""}> Siteden gizle</label>
    <div class="actions"><button class="primary">Kaydet</button>${!isNew && s.changed ? `<button type="button" id="undo">${s.added ? "Sistemi sil" : "Değişiklikleri geri al"}</button>` : ""}<button type="button" id="cancel">Vazgeç</button></div>`;
  form.hidden = false;
  form.scrollIntoView();
  form.onsubmit = e => {
    e.preventDefault();
    const values = Object.fromEntries(new FormData(form));
    values.hidden = !!values.hidden;
    values.featured = !!values.featured;
    for (const k of ["source", "img", "page"]) if (values[k] && !/^https:\/\/\S+$/.test(values[k])) return $("msg").textContent = "Adresler https:// ile başlamalı.";
    // Yalnızca değişen alanlar saklanır.
    const changed = Object.fromEntries(Object.entries(values).filter(([k, v]) => k === "category" || (typeof v === "boolean" ? v !== !!now[k] : v.trim() !== String(now[k] ?? ""))));
    if (values.img !== String(now.img ?? "") && !values.license.trim()) return $("msg").textContent = "Yeni görsel için lisans alanını doldur.";
    if (changed.img || changed.by !== undefined || changed.license !== undefined || changed.page !== undefined) Object.assign(changed, { img: values.img, by: values.by, license: values.license, page: values.page });
    if (isNew) {
      if (!values.name.trim() || !values.country.trim() || !values.source || (!values.about.trim() && !values.wiki.trim())) return $("msg").textContent = "Yeni sistem için ad, ülke, kaynak ve açıklama gerekli.";
      const id = values.name.toLowerCase().replace(/ı/g, "i").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "sistem";
      return save(d => {
        let free = id;
        while (site.systems.some(x => x.id === free) || d.added.some(x => x.id === free)) free += "-2";
        d.added.push({ ...values, id: free });
      }, "Panel: yeni sistem " + values.name);
    }
    if (!Object.keys(changed).length) return $("msg").textContent = "Değişiklik yok.";
    save(d => {
      if (s.added) Object.assign(d.added.find(a => a.id === s.id), changed);
      else d.systems[s.id] = { ...d.systems[s.id], ...changed };
    }, "Panel: " + s.name + " güncellendi");
  };
  $("cancel").onclick = () => form.hidden = true;
  if ($("undo")) $("undo").onclick = () => {
    if (!confirm(s.added ? "Sistem silinsin mi?" : "Bu sistemdeki değişiklikler geri alınsın mı?")) return;
    save(d => { delete d.systems[s.id]; d.added = d.added.filter(a => a.id !== s.id); }, "Panel: " + s.name + (s.added ? " silindi" : " geri alındı"));
  };
}

$("login").onsubmit = async e => {
  e.preventDefault();
  const secret = $("token").value.trim();
  [token, password] = /^(github_pat_|ghp_)/.test(secret) ? [secret, ""] : ["", secret];
  $("msg").textContent = "Kontrol ediliyor…";
  try {
    const repo = await github(REPO);
    if (!secret || !repo.permissions || !repo.permissions.push) throw new Error("yazma izni yok");
    edits = (await readEdits()).data;
    $("announcement").value = (edits.settings || {}).announcement || "";
    try { localStorage.setItem("nocount", "1"); } catch (x) {}
    $("panel").hidden = false;
    $("msg").textContent = "Giriş yapıldı.";
    deployStatus();
  } catch (err) {
    token = password = "";
    $("msg").textContent = "Giriş yapılamadı (" + err.message + ").";
  }
};
$("find").oninput = $("filter").onchange = list;
$("announce").onsubmit = e => {
  e.preventDefault();
  const announcement = $("announcement").value.trim();
  save(d => d.settings = { ...d.settings, announcement }, "Panel: duyuru güncellendi");
};
const show = filter => { $("find").value = ""; $("filter").value = filter; list(); $("results").scrollIntoView(); };
$("mine").onclick = () => show("Değiştirildi");
$("rebuild").onclick = () => {
  if (confirm("Site yeniden derlenip görseller tekrar aransın mı?")) save(d => d.rebuild = new Date().toISOString(), "Panel: yeniden yayınla");
};
$("backup").onclick = () => {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([JSON.stringify(edits, null, 1)], { type: "application/json" }));
  link.download = "midb-degisiklikler.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};

// Basit yatay çubuk listesi.
function chart(el, rows) {
  const max = Math.max(1, ...rows.map(r => r[1]));
  el.innerHTML = rows.map(([label, n]) => `<div class="bar"><span>${esc(label)}</span><i></i><span>${n}</span></div>`).join("") || '<p class="muted">Henüz veri yok.</p>';
  el.querySelectorAll("i").forEach((bar, k) => bar.style.width = rows[k][1] / max * 100 + "%");
}
const tally = list => Object.entries(list.reduce((sum, key) => (sum[key] = (sum[key] || 0) + 1, sum), {})).sort((a, b) => b[1] - a[1]);
function contentCharts() {
  const live = site.systems.filter(s => s.status === "Yayında");
  const names = Object.fromEntries(site.categories.map(c => [c.id, c.name]));
  chart($("byCategory"), tally(live.map(s => names[s.category] || s.category)));
  chart($("byCountry"), tally(live.flatMap(s => s.country.split(" / "))).slice(0, 15));
}
async function visitorStats() {
  try {
    const res = await fetch("/api/stats", { cache: "no-store" });
    if (!res.ok) throw new Error(res.status);
    const v = await res.json();
    $("visits").innerHTML = [["Bugün", v.today], ["7 gün", v.week], ["30 gün", v.month], ["Toplam", v.total]]
      .map(([k, x]) => `<div><b>${x.visits}</b><span>${k}, ${x.views} görüntüleme</span></div>`).join("");
    $("visitNote").textContent = "Büyük sayı ziyaret (tarayıcı oturumu). Giriş yaptığın cihaz sayılmaz.";
    chart($("days"), v.days.map(d => [d.day.slice(5), d.views]));
    const title = path => path === "/" ? "Ana sayfa" : (site.systems.find(s => "/sistem-" + s.id === path) || { name: path }).name;
    chart($("pages"), v.pages.map(p => [title(p.path), p.views]));
  } catch (e) {
    $("visitNote").textContent = "Ziyaret sayacı henüz yanıt vermiyor (" + e.message + ").";
  }
}
$("new").onclick = () => open(null);
$("results").onclick = e => {
  const row = e.target.closest("[data-id]");
  if (row) open(all().find(s => s.id === row.dataset.id));
};

fetch("/admin.json", { cache: "no-store" }).then(r => r.json()).then(data => {
  site = data;
  const t = data.stats;
  $("stats").innerHTML = [["Yayında", t.published], ["Elle gizli", t.off], ["Arama hatası", t.errors]]
    .map(([k, v]) => `<div><b>${v}</b><span>${k}</span></div>`).join("");
  $("built").textContent = "Son derleme: " + new Date(t.built).toLocaleString("tr") + ".";
  contentCharts();
}).catch(() => $("built").textContent = "Durum dosyası okunamadı.").finally(visitorStats);
deployStatus();
