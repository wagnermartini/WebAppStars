import path from "node:path";
import fs from "node:fs";
import type { Settings } from "./settings.js";

// Pure helpers for the download behaviour (the Electron part is in index.ts).

// A file name that is safe to create inside a folder: no path parts, no hidden or empty names.
export function safeName(name: string): string {
  let n = path.basename(String(name).replace(/\\/g, "/")).replace(/[\u0000-\u001f<>:"|?*]/g, "_").trim();
  n = n.replace(/^\.+/, "");
  if (!n) n = "download";
  return n.length > 200 ? n.slice(0, 200) : n;
}

// "report.pdf" becomes "report (1).pdf" when the name is taken, so nothing is overwritten.
export function uniquePath(dir: string, name: string, exists: (p: string) => boolean = fs.existsSync): string {
  const base = safeName(name);
  const ext = path.extname(base);
  const stem = ext ? base.slice(0, -ext.length) : base;
  let candidate = path.join(dir, base);
  for (let n = 1; exists(candidate) && n < 1000; n++) candidate = path.join(dir, `${stem} (${n})${ext}`);
  const resolved = path.resolve(candidate);
  if (!resolved.startsWith(path.resolve(dir) + path.sep)) throw new Error("Download path escapes the folder");
  return resolved;
}

export function targetFolder(s: Settings, systemDownloads: string): string {
  return s.downloads.folder || systemDownloads;
}
