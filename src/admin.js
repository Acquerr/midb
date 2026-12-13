// Yönetim paneli çekirdeği: giriş, GitHub bağlantısı, kaydetme ve sekmeler.
// Değişiklikler data/edits.json dosyasına yazılır; Cloudflare siteyi yeniden yayınlar.
const REPO = "https://api.github.com/repos/Acquerr/midb";
const FILE = REPO + "/contents/data/edits.json";
const $ = id => document.getElementById(id);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
let token = "", site = { systems: [], categories: [], stats: {} }, edits = { systems: {}, added: [] };

try { document.documentElement.dataset.theme = localStorage.getItem("theme") || (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark"); } catch (e) {}

// GitHub hatasını ne yapılacağını söyleyen bir cümleye çevirir.
function reason(status, detail) {
  if (status === 401) return "anahtar geçersiz veya süresi dolmuş, çıkış yapıp yeni anahtarla gir";
  if (status === 403 && !/rate limit/i.test(detail)) return "anahtarın yazma izni yok; GitHub'da anahtarı düzenle: Repository permissions → Contents → Read and write";
  if (status === 404) return "anahtar midb deposunu görmüyor; Repository access altında midb seçili olmalı";
  return "GitHub " + status + (detail ? ": " + detail : "");
}
async function github(url, options = {}) {
  const headers = { accept: "application/vnd.github+json" };
  if (token) headers.authorization = "Bearer " + token;
  const res = await fetch(url, { ...options, headers, cache: "no-store" });
  if (!res.ok) {
    const detail = (await res.json().catch(() => ({}))).message || "";
    throw Object.assign(new Error(reason(res.status, detail)), { status: res.status });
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

let toastTimer;
function toast(text, keep) {
  clearTimeout(toastTimer);
  $("msg").textContent = text;
  $("msg").hidden = false;
  if (!keep) toastTimer = setTimeout(() => $("msg").hidden = true, text.startsWith("Kaydedilemedi") ? 20000 : 5000);
}
// Kaydetmeden önce dosyanın son halini okur, yalnızca bu değişikliği uygular.
async function save(change, message) {
  toast("Kaydediliyor…", true);
  const write = async () => {
    const { sha, data } = await readEdits();
    change(data);
    await github(FILE, { method: "PUT", body: JSON.stringify({ message, branch: "main", sha, content: encode(JSON.stringify(data, null, 1) + "\n") }) });
    return data;
  };
  try {
    // Dosya bu arada değiştiyse (409) güncel haliyle bir kez daha denenir.
    const data = await write().catch(e => { if (e.status === 409) return write(); throw e; });
    edits = data;
    toast("Kaydedildi. Site birkaç dakika içinde güncellenir.");
    refresh();
    deployStatus();
    return true;
  } catch (e) {
    toast("Kaydedilemedi: " + e.message + ".");
    return false;
  }
}

// Sitedeki sistemler ile henüz yayınlanmamış panel değişikliklerini birleştirir.
function allSystems() {
  const fresh = edits.added.filter(a => !site.systems.some(s => s.id === a.id)).map(a => ({ ...a, added: true, status: "Yayın bekliyor" }));
  return [...site.systems, ...fresh].map(s => {
    const change = s.added ? edits.added.find(a => a.id === s.id) : edits.systems[s.id];
    return { ...s, ...change, changed: !!change, gone: s.added && !change };
  }).filter(s => !s.gone);
}
// Durum: [yazı, renk]
function statusOf(s) {
  if (s.hidden) return ["Gizli", ""];
  if (s.status === "Yayında") return ["Yayında", "ok"];
  if (s.status === "Elle gizlendi" || s.status === "Yayın bekliyor") return ["Yayın bekliyor", "run"];
  return ["Eksik bilgi", "bad"];
}
function download(name, text, type) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([text], { type }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

const TITLES = { home: "Özet", systems: "Sistemler", settings: "Ayarlar" };
function tab(name) {
  document.querySelectorAll("[data-view]").forEach(v => v.hidden = v.dataset.view !== name);
  document.querySelectorAll("[data-tab]").forEach(b => b.dataset.tab === name ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"));
  $("title").textContent = TITLES[name];
  scrollTo(0, 0);
}
document.querySelectorAll("[data-tab]").forEach(b => b.onclick = () => tab(b.dataset.tab));

$("peek").onclick = () => {
  const show = $("token").type === "password";
  $("token").type = show ? "text" : "password";
  $("peek").textContent = show ? "Gizle" : "Göster";
};
// Anahtar bu cihazda saklanır ki sayfa yenilenince tekrar sorulmasın; "Çıkış yap" siler.
// Siteye reklam gibi dış betikler eklenirse bu saklama yeniden düşünülmeli.
async function signIn(key) {
  const note = $("gateMsg");
  token = key;
  note.textContent = "Kontrol ediliyor…";
  try {
    const repo = await github(REPO);
    if (!repo.permissions || !repo.permissions.push) throw new Error("yazma izni yok");
    edits = (await readEdits()).data;
    try { localStorage.setItem("nocount", "1"); localStorage.setItem("adminKey", token); } catch (x) {}
    $("token").value = note.textContent = "";
    $("gate").hidden = true;
    $("panel").hidden = false;
    loadPanel();
  } catch (err) {
    token = "";
    if (err.status === 401) forget();
    note.textContent = "Giriş yapılamadı: " + err.message + ".";
  }
}
const forget = () => { try { localStorage.removeItem("adminKey"); } catch (e) {} };
$("login").onsubmit = e => {
  e.preventDefault();
  const key = $("token").value.trim();
  if (!key) return $("gateMsg").textContent = "GitHub anahtarını yapıştır.";
  signIn(key);
};
$("logout").onclick = () => { forget(); location.reload(); };
