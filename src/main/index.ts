import { app, BrowserWindow, shell, session, dialog, screen, Notification } from "electron";
import fs from "node:fs";
import path from "node:path";
import { configDir } from "./paths.js";
import * as registry from "./registry.js";
import { auditWrite } from "./audit.js";
import * as certs from "./certs.js";
import { setCount } from "./launcher.js";
import { decide as decidePermission, resolve as resolvePermissions } from "./permissions.js";
import { createBadge } from "./badge.js";
import { unreadFromTitle } from "./unread.js";
import { loadBlocker } from "./blocker.js";
import * as blocklists from "./blocklists.js";
import { decideOpen, isWeb, stayInWindow } from "./navpolicy.js";
import { attach as attachControls, strings as uiStrings } from "./controls.js";
import { enableScreenSharing } from "./screenshare.js";
import { load as loadSettings } from "./settings.js";
import { safeName, targetFolder, uniquePath } from "./downloads.js";
import { cleanUserAgent } from "./useragent.js";
import * as wstate from "./windowstate.js";
import { openManager, registerIpc } from "./manager.js";

function argValue(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : undefined;
}

// Session cookies would vanish on quit; give them a long expiry so logins survive restarts.
const SESSION_TTL_SECONDS = 30 * 24 * 3600;
function keepSessionCookies(ses: Electron.Session, appId: string): void {
  ses.cookies.on("changed", (_e, cookie, _cause, removed) => {
    if (removed || cookie.session !== true) return;
    const scheme = cookie.secure ? "https" : "http";
    const host = (cookie.domain ?? "").replace(/^\./, "");
    if (!host) return;
    void ses.cookies.set({
      url: `${scheme}://${host}${cookie.path ?? "/"}`,
      name: cookie.name,
      value: cookie.value,
      // A leading dot means a domain cookie; without it the cookie stays host only.
      domain: cookie.domain?.startsWith(".") ? cookie.domain : undefined,
      path: cookie.path,
      secure: cookie.secure,
      httpOnly: cookie.httpOnly,
      sameSite: cookie.sameSite,
      expirationDate: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS
    }).then(() => ses.cookies.flushStore()).catch(() => auditWrite("session.persist", "Error", appId, "Could not persist a session cookie"));
  });
}

function openWebApp(id: string): void {
  const web = registry.get(id);
  if (!web) {
    auditWrite("webapp.launch", "Error", id, "Unknown web app");
    app.quit();
    return;
  }
  const partition = `persist:webapp-${web.id}`;
  const ses = session.fromPartition(partition);
  // Permissions are per web app (see the manager); anything not offered there is always denied.
  const userAgent = cleanUserAgent(app.userAgentFallback);
  ses.setUserAgent(userAgent);
  const perms = resolvePermissions(web.permissions);
  ses.setPermissionRequestHandler((_wc, permission, cb, details) => {
    const types = (details as { mediaTypes?: string[] }).mediaTypes;
    const ok = decidePermission(permission, types, perms);
    auditWrite(`permission.${permission}`, ok ? "Allowed" : "Denied", web.id);
    cb(ok);
  });
  ses.setPermissionCheckHandler((_wc, permission, _origin, details) => {
    const mt = (details as { mediaType?: string }).mediaType;
    return decidePermission(permission, mt && mt !== "unknown" ? [mt] : undefined, perms);
  });
  keepSessionCookies(ses, web.id);
  // Spell checking: on by default, languages from Settings (the system language when none is chosen).
  const spell = web.spellcheck !== false;
  ses.setSpellCheckerEnabled(spell);
  const spellLangs = loadSettings().spellcheck.languages;
  if (spell && spellLangs.length) {
    const available = new Set(ses.availableSpellCheckerLanguages);
    const chosen = spellLangs.filter((l) => available.has(l));
    if (chosen.length) ses.setSpellCheckerLanguages(chosen);
  }
  enableScreenSharing(ses, web.id, perms.screen, () => BrowserWindow.getAllWindows()[0]);
  // Downloads: ask where to save (starting in the last folder used) or save straight into the chosen folder.
  let lastDir: string | undefined;
  ses.on("will-download", (_e, item) => {
    const s = loadSettings();
    const folder = targetFolder(s, app.getPath("downloads"));
    try {
      if (s.downloads.mode === "auto") {
        fs.mkdirSync(folder, { recursive: true });
        item.setSavePath(uniquePath(folder, item.getFilename()));
      } else {
        item.setSaveDialogOptions({ defaultPath: path.join(lastDir ?? folder, safeName(item.getFilename())) });
      }
    } catch (err) {
      auditWrite("download.start", "Error", web.id, (err as Error).message);
      item.cancel();
      return;
    }
    auditWrite("download.start", "Allowed", web.id, s.downloads.mode);
    const mainWin = BrowserWindow.getAllWindows()[0];
    item.on("updated", () => {
      const total = item.getTotalBytes();
      mainWin?.setProgressBar(total > 0 ? item.getReceivedBytes() / total : 2); // 2 means indeterminate
    });
    item.once("done", (_ev, state) => {
      mainWin?.setProgressBar(-1);
      auditWrite("download.finish", state === "completed" ? "Allowed" : "Denied", web.id, state);
      if (state !== "completed") return;
      const saved = item.getSavePath();
      lastDir = path.dirname(saved);
      if (s.downloads.notify && Notification.isSupported()) {
        const n = new Notification({ title: uiStrings()["download.done"] ?? "Download finished", body: path.basename(saved) });
        n.on("click", () => shell.showItemInFolder(saved));
        n.show();
      }
    });
  });
  if (web.blockAds) {
    const blocker = loadBlocker(path.join(app.getAppPath(), "lists"), path.join(configDir(), "filters"), blocklists.enabledFiles());
    void blocklists.refreshStale(); // newer lists apply the next time the web app starts
    let blockedCount = 0;
    ses.webRequest.onBeforeRequest((details, cb) => {
      const block = details.resourceType !== "mainFrame" && blocker.shouldBlock(details.url, web.url);
      if (block && ++blockedCount % 50 === 1) auditWrite("request.block", "Denied", web.id, `${blockedCount} blocked so far`);
      cb({ cancel: block });
    });
    auditWrite("blocker.enable", "Allowed", web.id, `${blocker.rules} rules`);
  }
  const stateFile = path.join(app.getPath("userData"), "window-state.json");
  const st = wstate.fit(wstate.load(stateFile), { width: 1200, height: 800 }, screen.getAllDisplays().map((d) => d.workArea));
  const win = new BrowserWindow({
    width: st.width,
    height: st.height,
    x: st.x,
    y: st.y,
    title: web.name,
    icon: web.icon && web.icon.endsWith(".png") ? web.icon : undefined,
    autoHideMenuBar: true,
    webPreferences: { partition, contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false, spellcheck: web.spellcheck !== false }
  });
  win.removeMenu();
  if (st.maximized) win.maximize();
  wstate.track(win, stateFile);
  // Web contents that belong to this web app: the main window and its login popups (same session).
  const owned = new Set<Electron.WebContents>([win.webContents]);
  const safePrefs = { contextIsolation: true, nodeIntegration: false, sandbox: true };
  const guard = (wc: Electron.WebContents): void => {
    attachControls(wc, web.id);
    wc.setWindowOpenHandler(({ url, features, disposition }) => {
      const d = decideOpen(url, web.url, features, disposition, web.extraSites ?? []);
      if (d === "deny") {
        auditWrite("navigation.blocked", "Denied", web.id, "Unsupported address");
        return { action: "deny" };
      }
      if (d === "external") {
        void shell.openExternal(url);
        auditWrite("navigation.external", "Allowed", web.id);
        return { action: "deny" };
      }
      auditWrite(d === "popup" ? "navigation.popup" : "navigation.window", "Allowed", web.id);
      return { action: "allow", overrideBrowserWindowOptions: { autoHideMenuBar: true, webPreferences: safePrefs } };
    });
    wc.on("did-create-window", (child) => {
      child.removeMenu();
      // Keep the reference: reading child.webContents after the window closed throws "Object has been destroyed".
      const childWc = child.webContents;
      owned.add(childWc);
      child.on("closed", () => owned.delete(childWc));
      guard(childWc);
    });
  };
  win.webContents.setUserAgent(userAgent);
  guard(win.webContents);
  // Only the main window is kept inside the web app's own site; login popups may visit any site.
  win.webContents.on("will-navigate", (e, url) => {
    if (!stayInWindow(url, web.url, web.extraSites ?? [])) {
      e.preventDefault();
      if (isWeb(url)) void shell.openExternal(url);
    }
  });
  // Client certificates: reuse the remembered choice, auto select a single one, otherwise ask once.
  app.on("select-client-certificate", (event, wc, reqUrl, list, callback) => {
    if (!wc || !owned.has(wc)) return;
    event.preventDefault();
    // Electron may pass a full URL or only host:port.
    const host = reqUrl.includes("://") ? new URL(reqUrl).host : reqUrl;
    auditWrite("certificate.request", "Allowed", web.id, `${list.length} candidate(s)`);
    const chosen = certs.pick(web.id, host, list);
    if (chosen) {
      auditWrite("certificate.select", "Allowed", web.id);
      callback(list.find((c) => c.fingerprint === chosen.fingerprint));
      return;
    }
    if (list.length === 0) {
      auditWrite("certificate.select", "Denied", web.id, "No client certificate available");
      callback();
      return;
    }
    const idx = dialog.showMessageBoxSync(win, {
      type: "question",
      message: `${host} requests a client certificate`,
      buttons: [...list.map((c) => c.subjectName), "Cancel"],
      cancelId: list.length
    });
    if (idx >= list.length) {
      auditWrite("certificate.select", "Denied", web.id, "Cancelled by user");
      callback();
      return;
    }
    certs.setChoice(web.id, host, list[idx].fingerprint);
    auditWrite("certificate.select", "Allowed", web.id);
    callback(list[idx]);
  });
  win.webContents.on("did-fail-load", (_e, code, desc, _u, isMain) => {
    if (isMain) auditWrite("webapp.load", "Error", web.id, `${desc} (${code})`);
  });
  // Unread counter: shown as a dock badge where supported. The page clears its own counter
  // (and so the title) once the user reads the messages.
  const badge = createBadge(
    async (n) => {
      const electronOk = app.setBadgeCount(n);
      return (await setCount(web.id, n)) || electronOk;
    },
    (n, ok) => auditWrite("badge.update", ok ? "Allowed" : "Denied", web.id, ok ? `count ${n}` : "Badge not supported here (no gdbus?)")
  );
  let titleTimer: NodeJS.Timeout | undefined;
  win.webContents.on("page-title-updated", (_e, title) => {
    // Titles flicker while the page starts and the user logs in; only the settled title counts.
    clearTimeout(titleTimer);
    titleTimer = setTimeout(() => badge.set(unreadFromTitle(title)), 400);
  });
  // The dock may not have been ready when the count was first announced (start up): say it again at key moments.
  const refresh = (): void => badge.refresh();
  win.webContents.on("did-finish-load", refresh);
  win.webContents.on("did-navigate-in-page", refresh);
  win.on("show", refresh);
  win.on("focus", refresh);
  win.on("blur", refresh);
  win.on("restore", refresh);
  win.on("minimize", refresh);
  const refreshTimer = setInterval(() => { if (badge.current > 0) badge.refresh(); }, 15000);
  win.on("closed", () => clearInterval(refreshTimer));
  win.on("close", () => { app.setBadgeCount(0); void setCount(web.id, 0); void ses.flushStorageData(); });
  win.webContents.on("did-finish-load", () => auditWrite("webapp.loaded", "Allowed", web.id));
  void win.loadURL(web.url);
  auditWrite("webapp.launch", "Allowed", web.id);
}

const id = argValue("--app");
if (!id && !app.requestSingleInstanceLock()) app.quit();
if (id) {
  // The Wayland app_id and desktop name must match the generated .desktop file.
  app.setName(`webappstars-${id}`);
  // Each web app has its own profile folder, so sessions, cookies and certificates never mix.
  app.setPath("userData", path.join(configDir(), "profiles", id));
  app.setDesktopName(`webappstars-${id}.desktop`);
  if (!app.requestSingleInstanceLock()) app.quit();
}
app.whenReady().then(() => {
  if (id) openWebApp(id);
  else {
    registerIpc();
    openManager();
  }
});
app.on("window-all-closed", () => app.quit());
