// Tam ekran sistem düzenleme ve yeni sistem ekleme.
const FIELDS = {
  "Temel bilgiler": [["name", "Ad"], ["country", "Ülke (ortak üretim: A / B)"], ["year", "Yıl"], ["maker", "Üretici"], ["role", "Tür / görev"], ["range", "Kamuya açık menzil"]],
  "Açıklama ve kaynak": [["about", "Açıklama"], ["wiki", "İngilizce Wikipedia makale adı"], ["source", "Kaynak adresi (https)"]],
  "Görsel": [["img", "Görsel adresi (https, özgür lisanslı)"], ["by", "Görsel sahibi"], ["license", "Görsel lisansı (ör. CC BY-SA 4.0)"], ["page", "Görselin kaynak sayfası (https)"]]
};
let dirty = false;
function closeEditor() {
  if (dirty && !confirm("Kaydetmeden çıkılsın mı?")) return;
  dirty = false;
  $("sheet").close();
}
function openEditor(s) {
  const isNew = !s, credit = (s && s.credit) || {};
  const now = s ? { ...s, source: s.source || (s.sources || [])[0], by: s.by ?? credit.by, license: s.license ?? credit.license, page: s.page ?? credit.page } : {};
  const form = $("edit");
  const field = ([k, label]) => `<label>${label}${k === "about" ? `<textarea name="${k}" rows="6">${esc(now[k])}</textarea>` : `<input name="${k}" value="${esc(now[k])}"${k === "year" ? ' inputmode="numeric"' : ""}${["source", "img", "page"].includes(k) ? ' type="url" autocapitalize="off"' : ""}>`}</label>`;
  form.innerHTML = `<div class="sheethead"><button type="button" id="cancel">Vazgeç</button><b>${isNew ? "Yeni sistem" : esc(s.name)}</b><button class="primary">Kaydet</button></div>
    <div class="fields">
    <p class="error" id="error" role="alert" hidden></p>
    ${!isNew && s.status === "Yayında" ? `<a class="btn small" href="/sistem-${esc(s.id)}" target="_blank" rel="noopener">Sitedeki sayfayı aç</a>` : ""}
    ${isNew ? `<label>Kategori<select name="category">${site.categories.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join("")}</select></label>` : ""}
    <img class="preview" id="preview" alt="Görsel önizleme"${now.img ? ` src="${esc(now.img)}"` : " hidden"}>
    ${Object.entries(FIELDS).map(([title, inputs]) => `<h2>${title}</h2>${inputs.map(field).join("")}`).join("")}
    <h2>Görünürlük</h2>
    <label class="check">Ana sayfada öne çıkar<input type="checkbox" name="featured" ${now.featured ? "checked" : ""}></label>
    <label class="check">Siteden gizle<input type="checkbox" name="hidden" ${now.hidden ? "checked" : ""}></label>
    ${!isNew && s.changed ? `<button type="button" class="danger" id="undo">${s.added ? "Sistemi sil" : "Değişiklikleri geri al"}</button>` : ""}
    </div>`;
  dirty = false;
  $("sheet").showModal();
  $("sheet").scrollTop = 0;

  const fail = text => { $("error").textContent = text; $("error").hidden = false; $("sheet").scrollTop = 0; };
  const done = async (change, message) => {
    if (await save(change, message)) { dirty = false; $("sheet").close(); }
    else fail($("msg").textContent);
  };
  $("preview").onerror = () => $("preview").hidden = true;
  form.oninput = e => {
    dirty = true;
    if (e.target.name !== "img") return;
    $("preview").hidden = !/^https:\/\/\S+$/.test(e.target.value);
    if (!$("preview").hidden) $("preview").src = e.target.value;
  };
  form.onsubmit = e => {
    e.preventDefault();
    const values = Object.fromEntries(new FormData(form));
    values.hidden = !!values.hidden;
    values.featured = !!values.featured;
    for (const k of ["source", "img", "page"]) if (values[k] && !/^https:\/\/\S+$/.test(values[k])) return fail("Adresler https:// ile başlamalı.");
    if (values.img !== String(now.img ?? "") && !values.license.trim()) return fail("Yeni görsel için lisans alanını doldur.");
    // Yalnızca değişen alanlar saklanır.
    const changed = Object.fromEntries(Object.entries(values).filter(([k, v]) => k === "category" || (typeof v === "boolean" ? v !== !!now[k] : v.trim() !== String(now[k] ?? ""))));
    if (changed.img || changed.by !== undefined || changed.license !== undefined || changed.page !== undefined) Object.assign(changed, { img: values.img, by: values.by, license: values.license, page: values.page });
    if (isNew) {
      if (!values.name.trim() || !values.country.trim() || !values.source || (!values.about.trim() && !values.wiki.trim())) return fail("Yeni sistem için ad, ülke, kaynak ve açıklama (veya Wikipedia adı) gerekli.");
      const id = values.name.toLowerCase().replace(/ı/g, "i").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "sistem";
      return done(d => {
        let free = id;
        while (site.systems.some(x => x.id === free) || d.added.some(x => x.id === free)) free += "-2";
        d.added.push({ ...values, id: free });
      }, "Panel: yeni sistem " + values.name);
    }
    if (!Object.keys(changed).length) return fail("Değişiklik yok.");
    done(d => {
      if (s.added) Object.assign(d.added.find(a => a.id === s.id), changed);
      else d.systems[s.id] = { ...d.systems[s.id], ...changed };
    }, "Panel: " + s.name + " güncellendi");
  };
  $("cancel").onclick = closeEditor;
  if ($("undo")) $("undo").onclick = () => {
    if (!confirm(s.added ? "Sistem silinsin mi?" : "Bu sistemdeki değişiklikler geri alınsın mı?")) return;
    done(d => { delete d.systems[s.id]; d.added = d.added.filter(a => a.id !== s.id); }, "Panel: " + s.name + (s.added ? " silindi" : " geri alındı"));
  };
}
$("new").onclick = () => openEditor(null);
$("sheet").addEventListener("cancel", e => { e.preventDefault(); closeEditor(); });
addEventListener("beforeunload", e => { if (dirty) e.preventDefault(); });
try {
  const saved = localStorage.getItem("adminKey");
  if (saved) signIn(saved);
} catch (e) {}
