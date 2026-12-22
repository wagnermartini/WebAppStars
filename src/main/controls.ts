import { app, BrowserWindow, Menu, shell, clipboard } from "electron";
import fs from "node:fs";
import path from "node:path";
import { isWeb } from "./navpolicy.js";
import { fromLocale } from "./lang.js";
import { auditWrite } from "./audit.js";

// Web app windows have no menu bar or address bar, so the usual browser keys and the right click menu are added here.
export type Action = "back" | "forward" | "reload" | "reloadHard" | "zoomIn" | "zoomOut" | "zoomReset" | "fullscreen";

export interface KeyInput { type: string; key: string; alt?: boolean; control?: boolean; shift?: boolean; meta?: boolean }

// Pure: which action a key press means, if any. Only these chords are taken from the page.
export function shortcut(i: KeyInput): Action | undefined {
  if (i.type !== "keyDown" || i.meta) return undefined;
  const k = i.key.length === 1 ? i.key.toLowerCase() : i.key;
  if (i.alt && !i.control && !i.shift) {
    if (k === "ArrowLeft") return "back";
    if (k === "ArrowRight") return "forward";
  }
  if (i.control && !i.alt) {
    if (k === "r") return i.shift ? "reloadHard" : "reload";
    if (k === "F5") return "reloadHard";
    if (k === "=" || k === "+") return "zoomIn";
    if (k === "-" || k === "_") return "zoomOut";
    if (k === "0") return "zoomReset";
  }
  if (!i.control && !i.alt && !i.shift && k === "F5") return "reload";
  if (!i.control && !i.alt && !i.shift && k === "F11") return "fullscreen";
  return undefined;
}

export function clampZoom(level: number): number {
  return Math.max(-3, Math.min(5, Math.round(level * 2) / 2));
}

export function strings(): Record<string, string> {
  const lang = fromLocale(app.getLocale());
  try {
    return JSON.parse(fs.readFileSync(path.join(app.getAppPath(), "i18n", `${lang}.json`), "utf8"));
  } catch {
    return {};
  }
}

function run(wc: Electron.WebContents, a: Action): void {
  const h = wc.navigationHistory;
  switch (a) {
    case "back": if (h.canGoBack()) h.goBack(); break;
    case "forward": if (h.canGoForward()) h.goForward(); break;
    case "reload": wc.reload(); break;
    case "reloadHard": wc.reloadIgnoringCache(); break;
    case "zoomIn": wc.setZoomLevel(clampZoom(wc.getZoomLevel() + 0.5)); break;
    case "zoomOut": wc.setZoomLevel(clampZoom(wc.getZoomLevel() - 0.5)); break;
    case "zoomReset": wc.setZoomLevel(0); break;
    case "fullscreen": { const w = BrowserWindow.fromWebContents(wc); if (w) w.setFullScreen(!w.isFullScreen()); break; }
  }
}

// Adds the keys and the context menu to a web contents of a web app (the main window and its popups).
export function attach(wc: Electron.WebContents, appId: string): void {
  wc.on("before-input-event", (event, input) => {
    const a = shortcut(input as KeyInput);
    if (!a) return;
    event.preventDefault();
    run(wc, a);
  });
  wc.on("context-menu", (_e, p) => {
    const t = strings();
    const items: Electron.MenuItemConstructorOptions[] = [];
    if (p.linkURL && isWeb(p.linkURL)) {
      items.push(
        { label: t["menu.openLink"] ?? "Open link in browser", click: () => { void shell.openExternal(p.linkURL); auditWrite("navigation.external", "Allowed", appId); } },
        { label: t["menu.copyLink"] ?? "Copy link address", click: () => clipboard.writeText(p.linkURL) },
        { type: "separator" }
      );
    }
    if (p.misspelledWord) {
      for (const sug of p.dictionarySuggestions.slice(0, 5)) items.push({ label: sug, click: () => wc.replaceMisspelling(sug) });
      if (p.dictionarySuggestions.length === 0) items.push({ label: t["menu.noSuggestions"] ?? "No suggestions", enabled: false });
      items.push(
        { label: t["menu.addWord"] ?? "Add to dictionary", click: () => wc.session.addWordToSpellCheckerDictionary(p.misspelledWord) },
        { type: "separator" }
      );
    }
    if (p.isEditable) {
      items.push({ role: "cut" }, { role: "copy" }, { role: "paste" }, { role: "selectAll" }, { type: "separator" });
    } else if (p.selectionText) {
      items.push({ role: "copy" }, { type: "separator" });
    }
    items.push(
      { label: t["menu.back"] ?? "Back", enabled: wc.navigationHistory.canGoBack(), click: () => run(wc, "back") },
      { label: t["menu.forward"] ?? "Forward", enabled: wc.navigationHistory.canGoForward(), click: () => run(wc, "forward") },
      { label: t["menu.reload"] ?? "Reload", click: () => run(wc, "reload") }
    );
    Menu.buildFromTemplate(items).popup();
  });
}
