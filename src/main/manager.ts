import { app, BrowserWindow, clipboard, dialog, ipcMain, screen, session } from "electron";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import * as registry from "./registry.js";
import * as desktop from "./desktop.js";
import * as icons from "./icons.js";
import { configDir } from "./paths.js";
import { cleanSites } from "./navpolicy.js";
import { CODES, LANGUAGES, fromLocale } from "./lang.js";
import * as appops from "./appops.js";
import * as backup from "./backup.js";
import * as backupio from "./backupio.js";
import * as appSettings from "./settings.js";
import * as diagnostics from "./diagnostics.js";
import * as about from "./about.js";
import * as blocklists from "./blocklists.js";
import * as perms from "./permissions.js";
import * as certstore from "./certstore.js";
import * as wstate from "./windowstate.js";
import { auditWrite } from "./audit.js";

// Command used by .desktop files: the AppImage itself, the packaged binary, or electron plus the app folder in development.
export function execCommand(): string[] {
  if (process.env.APPIMAGE) return [process.env.APPIMAGE];
  return app.isPackaged ? [process.execPath] : [process.execPath, app.getAppPath()];
}

export function slug(name: string): string {
  return name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "app";
}

function uniqueId(name: string): string {
  const base = slug(name);
  const ids = new Set(registry.list().map((a) => a.id));
  let id = base;
  for (let n = 2; ids.has(id); n++) id = `${base}-${n}`;
  return id;
}

function readStrings(lang: string): Record<string, string> {
  const safe = CODES.includes(lang) ? lang : "en";
  return JSON.parse(fs.readFileSync(path.join(app.getAppPath(), "i18n", `${safe}.json`), "utf8"));
}

function iconDataUrl(file?: string): string | null {
  if (!file || !fs.existsSync(file)) return null;
  const b = fs.readFileSync(file);
  return `data:image/${file.endsWith(".svg") ? "svg+xml" : "png"};base64,${b.toString("base64")}`;
}

export function registerIpc(): void {
  let pendingP12: string | null = null;
  let pendingBackup: backup.Backup | null = null;
  ipcMain.handle("backup:export", async (e, prefs: Record<string, string>) => {
    const win = BrowserWindow.fromWebContents(e.sender) ?? undefined;
    const r = await dialog.showSaveDialog(win!, { defaultPath: path.join(app.getPath("documents"), backup.defaultFileName()), filters: [{ name: "WebAppStars backup", extensions: ["json"] }] });
    if (r.canceled || !r.filePath) return { ok: false, canceled: true };
    const b = backupio.collect(about.version(), backup.cleanPrefs(prefs));
    backupio.writeBackup(r.filePath, b);
    return { ok: true, apps: b.apps.length, file: path.basename(r.filePath) };
  });
  ipcMain.handle("backup:pick", async (e) => {
    const win = BrowserWindow.fromWebContents(e.sender) ?? undefined;
    const r = await dialog.showOpenDialog(win!, { properties: ["openFile"], filters: [{ name: "WebAppStars backup", extensions: ["json"] }] });
    if (r.canceled || !r.filePaths[0]) return { ok: false, canceled: true };
    try {
      pendingBackup = backupio.readBackup(r.filePaths[0]);
      // The addresses are shown before anything is restored: a backup can add web apps for any address.
      const sites = pendingBackup.apps.slice(0, 100).map((a) => ({ name: a.name, origin: new URL(a.url).origin }));
      return { ok: true, apps: pendingBackup.apps.length, lists: pendingBackup.lists.length, createdAt: pendingBackup.createdAt, sites };
    } catch (err) {
      pendingBackup = null;
      auditWrite("backup.restore", "Denied", undefined, (err as Error).message);
      return { ok: false, error: (err as Error).message };
    }
  });
  ipcMain.handle("backup:restore", (_e, mode: string) => {
    if (!pendingBackup) return { ok: false, error: "No backup selected" };
    try {
      const r = backupio.restore(pendingBackup, mode === "replace" ? "replace" : "merge", execCommand());
      const prefs = pendingBackup.prefs;
      pendingBackup = null;
      return { ok: true, apps: r.apps, prefs };
    } catch (err) {
      return { ok: false, error: (err as Error).message };
    }
  });
  ipcMain.handle("settings:get", () => appSettings.load());
  ipcMain.handle("settings:set", (_e, input: unknown) => {
    const s = appSettings.save(input);
    auditWrite("settings.save", "Allowed");
    return s;
  });
  ipcMain.handle("settings:pickFolder", async (e) => {
    const win = BrowserWindow.fromWebContents(e.sender) ?? undefined;
    const r = await dialog.showOpenDialog(win!, { properties: ["openDirectory", "createDirectory"] });
    return r.canceled || !r.filePaths[0] ? null : r.filePaths[0];
  });
  ipcMain.handle("spell:languages", () => session.defaultSession.availableSpellCheckerLanguages);
  ipcMain.handle("about:get", () => about.info());
  ipcMain.handle("about:diagnostics", () => {
    const text = diagnostics.collect();
    clipboard.writeText(text);
    return text;
  });
  ipcMain.handle("about:open", (_e, key: string) => about.openLink(String(key)));
  ipcMain.handle("lists:get", () => blocklists.list());
  ipcMain.handle("lists:toggle", async (_e, id: string, on: boolean) => {
    blocklists.setEnabled(String(id), !!on);
    if (on) await blocklists.update(String(id)).catch(() => undefined); // fetch right away the first time
    return blocklists.list();
  });
  ipcMain.handle("lists:add", async (_e, name: string, url: string) => {
    const e = blocklists.add(String(name), String(url));
    await blocklists.update(e.id).catch(() => undefined);
    return blocklists.list();
  });
  ipcMain.handle("lists:remove", (_e, id: string) => { blocklists.remove(String(id)); return blocklists.list(); });
  ipcMain.handle("lists:update", async (_e, id: string) => {
    try { await blocklists.update(String(id)); return { ok: true, lists: blocklists.list() }; }
    catch (err) { return { ok: false, error: (err as Error).message, lists: blocklists.list() }; }
  });
  ipcMain.handle("certs:list", () => certstore.listDetailed());
  ipcMain.handle("certs:pick", async () => {
    const r = await dialog.showOpenDialog({ properties: ["openFile"], filters: [{ name: "PKCS#12", extensions: ["p12", "pfx"] }] });
    pendingP12 = r.canceled || !r.filePaths[0] ? null : r.filePaths[0];
    return pendingP12 ? path.basename(pendingP12) : null;
  });
  ipcMain.handle("certs:import", async (_e, password: string) => {
    if (!pendingP12) return { ok: false, reason: "failed" };
    const file = pendingP12;
    const r = await certstore.importP12(file, String(password));
    if (r.ok) pendingP12 = null;
    return r;
  });
  ipcMain.handle("certs:remove", (_e, nickname: string) => certstore.removeCert(String(nickname)));
  ipcMain.handle("apps:list", () => registry.list().map((a) => ({ ...a, permissions: perms.resolve(a.permissions) })));
  ipcMain.handle("perm:defaults", () => perms.DEFAULTS);
  ipcMain.handle("i18n:get", (_e, lang: string) => readStrings(String(lang)));
  ipcMain.handle("i18n:system", () => fromLocale(app.getLocale()));
  ipcMain.handle("i18n:languages", () => LANGUAGES);
  ipcMain.handle("icon:of", (_e, id: string) => iconDataUrl(registry.get(String(id))?.icon));
  ipcMain.handle("icon:detect", (_e, url: string) => icons.detect(String(url)));
  ipcMain.handle("icon:pick", async () => {
    const r = await dialog.showOpenDialog({ properties: ["openFile"], filters: [{ name: "Images", extensions: ["png", "svg", "ico", "jpg", "jpeg", "webp"] }] });
    if (r.canceled || !r.filePaths[0]) return null;
    const c = icons.fromFile(r.filePaths[0]);
    auditWrite("icon.upload", c ? "Allowed" : "Denied");
    return c ?? null;
  });
  ipcMain.handle("apps:save", (_e, input: { id: string | null; name: string; url: string; iconDataUrl: string | null; desktopShortcut: boolean; blockAds: boolean; permissions?: Partial<perms.Permissions>; extraSites?: string; spellcheck?: boolean }) => {
    const existing = input.id ? registry.get(input.id) : undefined;
    const id = existing ? existing.id : uniqueId(String(input.name));
    const webApp: registry.WebApp = { id, name: String(input.name).trim(), url: String(input.url).trim(), icon: existing?.icon, shortcut: !!input.desktopShortcut, blockAds: !!input.blockAds, permissions: perms.resolve(input.permissions), extraSites: cleanSites(input.extraSites), spellcheck: input.spellcheck !== false };
    appops.installApp(webApp, input.iconDataUrl ? String(input.iconDataUrl) : null, execCommand());
  });
  ipcMain.handle("apps:remove", (_e, id: string) => appops.removeApp(String(id)));
  ipcMain.handle("apps:launch", (_e, id: string) => {
    const a = registry.get(String(id));
    if (!a) return;
    const [cmd, ...rest] = execCommand();
    spawn(cmd, [...rest, "--app", a.id, ...(process.env.WEBAPPSTARS_NO_SANDBOX ? ["--no-sandbox"] : [])], { detached: true, stdio: "ignore" }).unref();
    auditWrite("webapp.launch.request", "Allowed", a.id);
  });
}

export function openManager(): BrowserWindow {
  const stateFile = path.join(configDir(), "manager-window.json");
  const st = wstate.fit(wstate.load(stateFile), { width: 900, height: 680 }, screen.getAllDisplays().map((d) => d.workArea));
  const win = new BrowserWindow({
    width: st.width,
    height: st.height,
    x: st.x,
    y: st.y,
    title: "WebAppStars",
    autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, "..", "preload", "index.js"), contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  win.removeMenu();
  if (st.maximized) win.maximize();
  wstate.track(win, stateFile);
  void win.loadFile(path.join(app.getAppPath(), "src", "renderer", "index.html"));
  return win;
}
