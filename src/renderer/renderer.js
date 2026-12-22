"use strict";
const $ = (id) => document.getElementById(id);
const pref = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
const setPref = (k, v) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } };
let strings = {};
let editing = null; // id being edited, or null
let iconData = null; // data URL of the chosen icon, null keeps the existing one
const t = (k) => strings[k] ?? k;

function applyStrings() {
  document.querySelectorAll("[data-i18n]").forEach((e) => { e.textContent = t(e.dataset.i18n); });
  document.querySelectorAll("[data-i18n-placeholder]").forEach((e) => { e.placeholder = t(e.dataset.i18nPlaceholder); });
}

function applyTheme() {
  const theme = pref("theme", matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  const root = document.documentElement;
  root.dataset.theme = theme;
  $("theme").value = theme;
  $("customColors").hidden = theme !== "custom";
  for (const p of ["--bg", "--accent", "--text"]) root.style.removeProperty(p);
  if (theme === "custom") {
    const bg = pref("bg", "#fff4e0"), accent = pref("accent", "#d9480f");
    $("bg").value = bg; $("accent").value = accent;
    root.style.setProperty("--bg", bg);
    root.style.setProperty("--accent", accent);
    const n = parseInt(bg.slice(1), 16);
    const lum = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
    root.style.setProperty("--text", lum > 0.5 ? "#1d1d22" : "#ececf1");
  }
}

async function loadLang(lang) {
  setPref("lang", lang);
  strings = await wa.strings(lang);
  $("lang").value = lang;
  document.documentElement.lang = lang;
  applyStrings();
  await renderList();
  if (!$("settingsView").hidden) showSettings(); // redraw the parts of Settings built from code, in the new language
}

async function renderList() {
  const apps = await wa.list();
  const ul = $("apps");
  ul.replaceChildren();
  $("empty").hidden = apps.length > 0;
  for (const a of apps) {
    const li = document.createElement("li");
    const img = document.createElement("img");
    img.alt = "";
    wa.iconOf(a.id).then((u) => { if (u) img.src = u; });
    const meta = document.createElement("div");
    meta.className = "meta";
    const b = document.createElement("b"); b.textContent = a.name;
    const s = document.createElement("small"); s.textContent = new URL(a.url).origin; s.title = a.url; // base address only, full URL on hover
    meta.append(b, s);
    const mk = (label, fn, cls) => { const x = document.createElement("button"); x.textContent = t(label); if (cls) x.className = cls; x.onclick = fn; return x; };
    li.append(img, meta,
      mk("list.open", () => wa.launch(a.id), "primary"),
      mk("list.edit", () => showForm(a)),
      mk("list.remove", async () => { if (confirm(t("confirm.remove"))) { await wa.remove(a.id); renderList(); } }, "danger"));
    ul.append(li);
  }
}

function showPreview(dataUrl) {
  const img = $("iconPreview");
  if (dataUrl) img.src = dataUrl; else img.removeAttribute("src");
  img.style.visibility = dataUrl ? "visible" : "hidden"; // avoids the broken image symbol
}

function setPreview(dataUrl) {
  iconData = dataUrl;
  showPreview(dataUrl);
}

function showForm(app) {
  editing = app ? app.id : null;
  $("name").value = app ? app.name : "";
  $("url").value = app ? app.url : "";
  $("shortcut").checked = app ? !!app.shortcut : false;
  $("blockAds").checked = app ? !!app.blockAds : false;
  $("spellcheck").checked = app ? app.spellcheck !== false : true;
  $("extraSites").value = app ? (app.extraSites ?? []).join("\n") : "";
  wa.permDefaults().then((d) => document.querySelectorAll("[data-perm]").forEach((c) => { c.checked = (app?.permissions ?? d)[c.dataset.perm]; }));
  $("choices").replaceChildren();
  $("iconStatus").textContent = "";
  $("error").hidden = true;
  setPreview(null);
  if (app) wa.iconOf(app.id).then((u) => { if (!iconData) showPreview(u); });
  $("settingsView").hidden = true;
  $("listView").hidden = true;
  $("formView").hidden = false;
}

async function renderCerts() {
  const ul = $("certList");
  ul.replaceChildren();
  const r = await wa.certList();
  for (const name of r.names) {
    const li = document.createElement("li");
    const sp = document.createElement("span"); sp.textContent = name;
    const rm = document.createElement("button"); rm.type = "button"; rm.className = "danger"; rm.textContent = t("list.remove");
    rm.onclick = async () => { if (confirm(t("cert.confirmRemove"))) { await wa.certRemove(name); renderCerts(); } };
    li.append(sp, rm);
    ul.append(li);
  }
  let status = "";
  if (r.error === "no-store") status = `${t("cert.noStore")} (${r.dir})`;
  else if (r.error === "missing-tool") status = t("cert.missingTool");
  else if (r.error === "failed") status = `${t("cert.listFailed")} (${r.detail ?? ""})`;
  else if (r.names.length === 0) status = r.total > 0 ? `${t("cert.noneForClient")} (${r.total} ${t("cert.inStore")}, ${r.dir})` : `${t("cert.none")} (${r.dir})`;
  $("certStatus").textContent = status;
}

$("certPick").onclick = async () => {
  const f = await wa.certPick();
  $("certFile").textContent = f ?? "";
  $("certPw").hidden = !f;
  $("certMsg").textContent = "";
  $("certPassword").value = "";
};
$("certGo").onclick = async () => {
  const r = await wa.certImport($("certPassword").value);
  $("certPassword").value = "";
  if (r.ok) { $("certPw").hidden = true; $("certFile").textContent = ""; $("certMsg").textContent = t("cert.ok"); renderCerts(); }
  else $("certMsg").textContent = t(r.reason === "wrong-password" ? "cert.wrongPassword" : r.reason === "missing-tool" ? "cert.missingTool" : "cert.failed");
};

function showList() { $("formView").hidden = true; $("settingsView").hidden = true; $("listView").hidden = false; renderList(); }

function when(iso) { try { return new Date(iso).toLocaleDateString(document.documentElement.lang); } catch { return ""; } }

function renderLists(lists) {
  const ul = $("blockLists");
  ul.replaceChildren();
  for (const l of lists) {
    const li = document.createElement("li");
    const cb = document.createElement("input"); cb.type = "checkbox"; cb.checked = l.enabled;
    cb.onchange = async () => { $("listMsg").textContent = cb.checked ? t("lists.downloading") : ""; renderLists(await wa.listsToggle(l.id, cb.checked)); $("listMsg").textContent = ""; };
    const meta = document.createElement("div"); meta.className = "meta";
    const b = document.createElement("b"); b.textContent = l.name;
    const sm = document.createElement("small");
    sm.textContent = l.updated ? `${l.rules} ${t("lists.rules")} · ${t("lists.updated")} ${when(l.updated)}` : (l.enabled ? t("lists.notYet") : l.url);
    meta.append(b, sm);
    li.append(cb, meta);
    const up = document.createElement("button"); up.type = "button"; up.textContent = t("lists.update");
    up.onclick = async () => { $("listMsg").textContent = t("lists.downloading"); const r = await wa.listsUpdate(l.id); renderLists(r.lists); $("listMsg").textContent = r.ok ? "" : `${t("lists.failed")} (${r.error})`; };
    li.append(up);
    if (!l.builtin) {
      const rm = document.createElement("button"); rm.type = "button"; rm.className = "danger"; rm.textContent = t("list.remove");
      rm.onclick = async () => renderLists(await wa.listsRemove(l.id));
      li.append(rm);
    }
    ul.append(li);
  }
}

$("listAdd").onclick = async () => {
  try { renderLists(await wa.listsAdd($("listName").value, $("listUrl").value)); $("listName").value = ""; $("listUrl").value = ""; $("listMsg").textContent = ""; }
  catch (err) { $("listMsg").textContent = t("lists.invalid"); }
};

function currentPrefs() {
  const out = { lang: pref("lang", "en"), theme: pref("theme", "light") };
  if (pref("accent", "")) out.accent = pref("accent", "");
  if (pref("bg", "")) out.bg = pref("bg", "");
  return out;
}

$("backupExport").onclick = async () => {
  const r = await wa.backupExport(currentPrefs());
  if (r.canceled) return;
  $("backupMsg").textContent = r.ok ? `${t("backup.saved")} (${r.apps} ${t("backup.apps")}, ${r.file})` : t("error.generic");
};
$("backupPick").onclick = async () => {
  $("backupMsg").textContent = "";
  const r = await wa.backupPick();
  if (r.canceled) return;
  if (!r.ok) { $("backupChoice").hidden = true; $("backupMsg").textContent = `${t("backup.invalid")} (${r.error})`; return; }
  $("backupFound").textContent = `${t("backup.found")}: ${r.apps} ${t("backup.apps")}${r.createdAt ? " · " + when(r.createdAt) : ""}`;
  const ul = $("backupSites");
  ul.replaceChildren();
  for (const site of r.sites ?? []) {
    const li = document.createElement("li");
    const b = document.createElement("b"); b.textContent = site.name;
    const o = document.createElement("span"); o.className = "hint"; o.textContent = " " + site.origin;
    li.append(b, o);
    ul.append(li);
  }
  $("backupChoice").hidden = false;
};
$("backupCancel").onclick = () => { $("backupChoice").hidden = true; };
async function doRestore(mode) {
  const r = await wa.backupRestore(mode);
  $("backupChoice").hidden = true;
  if (!r.ok) { $("backupMsg").textContent = `${t("backup.failed")} (${r.error})`; return; }
  for (const [k, v] of Object.entries(r.prefs ?? {})) setPref(k, v);
  applyTheme();
  await loadLang(pref("lang", "en"));
  $("backupMsg").textContent = `${t("backup.restored")} (${r.apps} ${t("backup.apps")})`;
}
$("backupMerge").onclick = () => doRestore("merge");
$("backupReplace").onclick = () => { if (confirm(t("backup.confirmReplace"))) doRestore("replace"); };

document.querySelectorAll("[data-link]").forEach((b) => { b.onclick = () => wa.aboutOpen(b.dataset.link); });

$("diagCopy").onclick = async () => { await wa.aboutDiagnostics(); $("diagMsg").textContent = t("about.diagDone"); };

async function renderAbout() {
  const a = await wa.aboutGet();
  $("aboutVersion").textContent = "v" + a.version;
  $("aboutEngine").textContent = `Electron ${a.electron} · Chromium ${a.chromium}`;
  $("aboutLicense").textContent = a.license;
  $("aboutRepo").textContent = a.repo;
}

let currentSettings = null;
async function loadGlobalSettings() {
  currentSettings = await wa.settingsGet();
  document.querySelectorAll('input[name="dlMode"]').forEach((r) => { r.checked = r.value === currentSettings.downloads.mode; });
  $("dlNotify").checked = currentSettings.downloads.notify;
  $("dlFolder").textContent = currentSettings.downloads.folder || t("dl.default");
  const langs = await wa.spellLanguages();
  const box = $("spellLangs");
  box.replaceChildren();
  let names = null;
  try { names = new Intl.DisplayNames([document.documentElement.lang || "en"], { type: "language" }); } catch { names = null; }
  for (const code of langs) {
    const l = document.createElement("label");
    const cb = document.createElement("input"); cb.type = "checkbox"; cb.value = code; cb.checked = currentSettings.spellcheck.languages.includes(code);
    cb.onchange = saveGlobalSettings;
    const sp = document.createElement("span"); let label = code; try { label = `${names?.of(code) ?? code} (${code})`; } catch { /* keep the code */ }
    sp.textContent = label;
    l.append(cb, sp);
    box.append(l);
  }
}
async function saveGlobalSettings() {
  const mode = document.querySelector('input[name="dlMode"]:checked')?.value ?? "ask";
  const languages = [...document.querySelectorAll("#spellLangs input:checked")].map((c) => c.value);
  currentSettings = await wa.settingsSet({ downloads: { mode, folder: currentSettings.downloads.folder, notify: $("dlNotify").checked }, spellcheck: { languages } });
  $("dlFolder").textContent = currentSettings.downloads.folder || t("dl.default");
}
document.querySelectorAll('input[name="dlMode"]').forEach((r) => { r.onchange = saveGlobalSettings; });
$("dlNotify").onchange = saveGlobalSettings;
$("dlChoose").onclick = async () => { const f = await wa.pickFolder(); if (f) { currentSettings.downloads.folder = f; await saveGlobalSettings(); } };
$("dlReset").onclick = async () => { currentSettings.downloads.folder = ""; await saveGlobalSettings(); };

function showSettings() {
  loadGlobalSettings();
  renderAbout();
  wa.listsGet().then(renderLists);
  $("certPw").hidden = true; $("certFile").textContent = ""; $("certMsg").textContent = "";
  renderCerts();
  $("listView").hidden = true;
  $("formView").hidden = true;
  $("settingsView").hidden = false;
}
$("settings").onclick = showSettings;
$("settingsBack").onclick = showList;

function showChoices(list) {
  const box = $("choices");
  box.replaceChildren();
  list.forEach((c, i) => {
    const img = document.createElement("img");
    img.src = c.dataUrl; img.alt = ""; img.title = c.pixels + " px";
    img.onclick = () => { setPreview(c.dataUrl); box.querySelectorAll("img").forEach((x) => x.classList.remove("sel")); img.classList.add("sel"); };
    box.append(img);
    if (i === 0) img.click();
  });
}

$("detect").onclick = async () => {
  const url = $("url").value;
  if (!url) return;
  $("iconStatus").textContent = t("form.detecting");
  const list = await wa.detectIcon(url);
  $("iconStatus").textContent = list.length ? "" : t("form.noIcon");
  showChoices(list);
};
$("upload").onclick = async () => { const c = await wa.pickIcon(); if (c) { $("choices").replaceChildren(); setPreview(c.dataUrl); } };
$("url").onchange = () => { if (!editing && !iconData && $("url").value) $("detect").click(); };
$("add").onclick = () => showForm(null);
$("cancel").onclick = showList;
$("form").onsubmit = async (e) => {
  e.preventDefault();
  try {
    await wa.save({ id: editing, name: $("name").value.trim(), url: $("url").value.trim(), iconDataUrl: iconData, desktopShortcut: $("shortcut").checked, blockAds: $("blockAds").checked, extraSites: $("extraSites").value, spellcheck: $("spellcheck").checked, permissions: Object.fromEntries([...document.querySelectorAll("[data-perm]")].map((c) => [c.dataset.perm, c.checked])) });
    showList();
  } catch (err) {
    $("error").textContent = String(err.message ?? t("error.generic")).replace(/^Error invoking remote method '[^']+': (Error: )?/, "");
    $("error").hidden = false;
  }
};
$("lang").onchange = (e) => loadLang(e.target.value);
$("theme").onchange = (e) => { setPref("theme", e.target.value); applyTheme(); };
$("accent").oninput = (e) => { setPref("accent", e.target.value); applyTheme(); };
$("bg").oninput = (e) => { setPref("bg", e.target.value); applyTheme(); };

(async () => {
  applyTheme();
  for (const l of await wa.languages()) { const o = document.createElement("option"); o.value = l.code; o.textContent = l.label; $("lang").append(o); }
  await loadLang(pref("lang", await wa.systemLang()));
})();
