import fs from "node:fs";
import os from "node:os";
import { execFile } from "node:child_process";
import path from "node:path";
import { dataHome } from "./paths.js";
import { auditWrite } from "./audit.js";
import { detect, shortcutTrust } from "./desktopenv.js";
import type { WebApp } from "./registry.js";

export function wmClass(app: WebApp): string {
  return `webappstars-${app.id}`;
}

// Pure function: builds the .desktop file content. The file name must equal StartupWMClass
// so GNOME on Wayland groups the window under this entry (app_id matches the desktop file name).
export function desktopEntry(app: WebApp, exec: string[], iconPath?: string): string {
  const q = (s: string) => `"${s.replace(/(["\\$`])/g, "\\$1")}"`;
  return [
    "[Desktop Entry]",
    "Type=Application",
    `Name=${app.name.replace(/[\r\n]/g, " ")}`,
    `Exec=${exec.map(q).join(" ")} --app ${app.id}`,
    `Icon=${iconPath ?? "applications-internet"}`,
    `StartupWMClass=${wmClass(app)}`,
    "Categories=Network;",
    "Terminal=false",
    ""
  ].join("\n");
}

export function desktopFilePath(app: WebApp): string {
  return path.join(dataHome(), "applications", `${wmClass(app)}.desktop`);
}

function desktopFolder(): string {
  const home = process.env.HOME ?? os.homedir();
  try {
    const m = /XDG_DESKTOP_DIR="?([^"\n]+)"?/.exec(fs.readFileSync(path.join(home, ".config", "user-dirs.dirs"), "utf8"));
    if (m) return m[1].replace("$HOME", home);
  } catch { /* use default */ }
  return path.join(home, "Desktop");
}

export function shortcutPath(app: WebApp): string {
  return path.join(desktopFolder(), `${wmClass(app)}.desktop`);
}

// Writes the entry for the start menu (applications folder) and, when asked, a shortcut on the desktop.
export function install(app: WebApp, exec: string[], iconPath?: string, desktopShortcut = false): void {
  const f = desktopFilePath(app);
  const text = desktopEntry(app, exec, iconPath);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, text, { mode: 0o755 });
  if (desktopShortcut) {
    const s = shortcutPath(app);
    fs.mkdirSync(path.dirname(s), { recursive: true });
    fs.writeFileSync(s, text, { mode: 0o755 });
    // Desktops show launchers they do not trust as broken files or ask for confirmation, and each keeps the "trusted"
    // mark in its own way (GNOME and Cinnamon: trusted flag, XFCE: a checksum of the file, KDE: executable bit only).
    for (const args of shortcutTrust(detect(process.env).family, s, text)) execFile("gio", args, () => undefined);
  } else fs.rmSync(shortcutPath(app), { force: true });
  execFile("update-desktop-database", [path.dirname(f)], () => undefined); // optional, ignore errors
  auditWrite("desktop.install", "Allowed", app.id);
}

export function uninstall(app: WebApp): void {
  fs.rmSync(desktopFilePath(app), { force: true });
  fs.rmSync(shortcutPath(app), { force: true });
  auditWrite("desktop.uninstall", "Allowed", app.id);
}
