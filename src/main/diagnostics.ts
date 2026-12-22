import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { app, Notification } from "electron";
import { detect, redact } from "./desktopenv.js";
import { toolPath } from "./certstore.js";
import * as about from "./about.js";

export function findInPath(name: string): string | undefined {
  for (const dir of (process.env.PATH ?? "").split(":")) {
    const f = path.join(dir, name);
    if (dir && fs.existsSync(f)) return f;
  }
  return undefined;
}

function distro(): string {
  try {
    const m = /^PRETTY_NAME="?([^"\n]+)"?/m.exec(fs.readFileSync("/etc/os-release", "utf8"));
    if (m) return m[1];
  } catch { /* not available */ }
  return "unknown";
}

// Technical details for bug reports and compatibility reports. No names, no addresses, no folders of the user.
export function collect(): string {
  const d = detect(process.env);
  const where = (n: string) => { const p = findInPath(n); return p ? "found" : "missing"; };
  const cert = (n: string) => { const p = toolPath(n); return !p ? "missing" : p.includes("resources") ? "bundled copy" : "system"; };
  const install = process.env.APPIMAGE ? "AppImage" : process.env.FLATPAK_ID ? "Flatpak" : app.isPackaged ? "package (.deb or .rpm)" : "from source";
  const lines = [
    `WebAppStars ${about.version()} (${install})`,
    `Electron ${process.versions.electron}, Chromium ${process.versions.chrome}, Node ${process.versions.node}`,
    `System: ${distro()}, kernel ${os.release()}, ${os.arch()}`,
    `Desktop: ${d.names.join(":") || "unknown"} (${d.family}), session: ${d.session}`,
    `Wayland display set: ${process.env.WAYLAND_DISPLAY ? "yes" : "no"}, X11 display set: ${process.env.DISPLAY ? "yes" : "no"}`,
    `Locale: ${app.getLocale()}`,
    `Notifications supported: ${Notification.isSupported() ? "yes" : "no"}`,
    `Tools: certutil ${cert("certutil")}, pk12util ${cert("pk12util")}, gdbus ${where("gdbus")}, gio ${where("gio")}, xdg-open ${where("xdg-open")}`
  ];
  return redact(lines.join("\n"), process.env.HOME ?? os.homedir(), os.userInfo().username);
}
