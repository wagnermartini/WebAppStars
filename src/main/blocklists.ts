import fs from "node:fs";
import path from "node:path";
import { configDir, dataHome } from "./paths.js";
import { auditWrite } from "./audit.js";
import { Blocker } from "./blocker.js";

// Global ad and tracker lists, managed in Settings and used by every web app that has blocking switched on.
export interface ListEntry {
  id: string;
  name: string;
  url: string; // https only; empty for the bundled list
  enabled: boolean;
  builtin?: boolean; // presets can be switched off but not removed
  updated?: string; // ISO time of the last download
  rules?: number;
}

export const PRESETS: ListEntry[] = [
  { id: "lowe", name: "Peter Lowe's ad and tracking servers", url: "https://pgl.yoyo.org/adservers/serverlist.php?hostformat=hosts&showintro=0&mimetype=plaintext", enabled: false, builtin: true },
  { id: "adguard-dns", name: "AdGuard DNS filter", url: "https://adguardteam.github.io/AdGuardSDNSFilter/Filters/filter.txt", enabled: false, builtin: true },
  { id: "stevenblack", name: "StevenBlack unified hosts", url: "https://raw.githubusercontent.com/StevenBlack/hosts/master/hosts", enabled: false, builtin: true },
  { id: "easylist", name: "EasyList (domain rules only)", url: "https://easylist.to/easylist/easylist.txt", enabled: false, builtin: true },
  { id: "easyprivacy", name: "EasyPrivacy (domain rules only)", url: "https://easylist.to/easylist/easyprivacy.txt", enabled: false, builtin: true }
];

const MAX_BYTES = 30 * 1024 * 1024;
const STALE_MS = 7 * 24 * 3600 * 1000;

const indexFile = () => path.join(configDir(), "blocklists.json");
export const filtersDir = () => path.join(dataHome(), "WebAppStars", "filters");
const listFile = (id: string) => path.join(filtersDir(), `${id}.txt`);

export function validId(id: string): boolean {
  return /^[a-z0-9][a-z0-9-]{0,40}$/.test(id);
}

export function validUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && !u.username && !u.password;
  } catch {
    return false;
  }
}

export function list(): ListEntry[] {
  let saved: ListEntry[] = [];
  try { saved = JSON.parse(fs.readFileSync(indexFile(), "utf8")) as ListEntry[]; } catch { /* first run */ }
  // Presets first (keeping what the user saved for them), then the user's own lists.
  const presets = PRESETS.map((p) => ({ ...p, ...(saved.find((s) => s.id === p.id) ?? {}), url: p.url, name: p.name, builtin: true }));
  const own = saved.filter((s) => !PRESETS.some((p) => p.id === s.id) && validId(s.id) && validUrl(s.url));
  return [...presets, ...own];
}

function save(entries: ListEntry[]): void {
  fs.mkdirSync(path.dirname(indexFile()), { recursive: true });
  fs.writeFileSync(indexFile(), JSON.stringify(entries, null, 2));
}

export function setEnabled(id: string, enabled: boolean): void {
  const all = list();
  const e = all.find((x) => x.id === id);
  if (!e) return;
  e.enabled = enabled;
  save(all);
  auditWrite("blocklist.toggle", "Allowed", undefined, `${id} ${enabled ? "on" : "off"}`);
}

export function add(name: string, url: string): ListEntry {
  if (!name.trim() || !validUrl(url)) {
    auditWrite("blocklist.add", "Denied", undefined, "Invalid name or address");
    throw new Error("Invalid name or address (https only)");
  }
  const all = list();
  let id = name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 30) || "list";
  for (let n = 2; all.some((x) => x.id === id); n++) id = `${id.replace(/-\d+$/, "")}-${n}`;
  const e: ListEntry = { id, name: name.trim().slice(0, 60), url, enabled: true };
  all.push(e);
  save(all);
  auditWrite("blocklist.add", "Allowed", undefined, id);
  return e;
}

export function remove(id: string): void {
  const all = list();
  const e = all.find((x) => x.id === id);
  if (!e || e.builtin) return;
  save(all.filter((x) => x.id !== id));
  fs.rmSync(listFile(id), { force: true });
  auditWrite("blocklist.remove", "Allowed", undefined, id);
}

// Downloads one list. The text is only ever parsed as rules, never executed.
export async function update(id: string): Promise<ListEntry | undefined> {
  const all = list();
  const e = all.find((x) => x.id === id);
  if (!e || !e.url) return e;
  try {
    const r = await fetch(e.url, { redirect: "follow", signal: AbortSignal.timeout(30000), headers: { "user-agent": "WebAppStars" } });
    if (!r.ok || !r.url.startsWith("https:")) throw new Error(`HTTP ${r.status}`);
    const body = Buffer.from(await r.arrayBuffer());
    if (body.length === 0 || body.length > MAX_BYTES) throw new Error("Unexpected size");
    const text = body.toString("utf8");
    const b = new Blocker();
    b.addList(text);
    if (b.rules === 0) throw new Error("No usable rules");
    fs.mkdirSync(filtersDir(), { recursive: true });
    fs.writeFileSync(listFile(id), text);
    e.updated = new Date().toISOString();
    e.rules = b.rules;
    save(all);
    auditWrite("blocklist.update", "Allowed", undefined, `${id} ${b.rules} rules`);
  } catch (err) {
    auditWrite("blocklist.update", "Error", undefined, `${id}: ${(err as Error).message}`);
    throw err;
  }
  return e;
}

// Files of the enabled lists that have been downloaded, for the blocker to load.
export function enabledFiles(): string[] {
  return list().filter((e) => e.enabled && e.url && fs.existsSync(listFile(e.id))).map((e) => listFile(e.id));
}

// Background refresh of enabled lists that are missing or older than a week. Takes effect the next time a web app starts.
export async function refreshStale(): Promise<void> {
  for (const e of list()) {
    if (!e.enabled || !e.url) continue;
    const stale = !e.updated || Date.now() - Date.parse(e.updated) > STALE_MS || !fs.existsSync(listFile(e.id));
    if (stale) await update(e.id).catch(() => undefined);
  }
}
