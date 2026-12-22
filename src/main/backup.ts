import type { WebApp } from "./registry.js";
import { validate } from "./registry.js";
import { resolve as resolvePermissions } from "./permissions.js";
import type { Permissions } from "./permissions.js";
import { cleanSites } from "./navpolicy.js";
import { validId, validUrl } from "./blocklists.js";
import { CODES } from "./lang.js";
import { sanitize as sanitizeSettings } from "./settings.js";
import type { Settings } from "./settings.js";

// Backup file: plain JSON with the web apps, their icons, the block list choices and the interface preferences.
// It deliberately holds no logins (cookies are tied to this machine) and no certificate keys.
export const FORMAT = "webappstars-backup";
export const MAX_BYTES = 20 * 1024 * 1024;
const MAX_ICON = 3 * 1024 * 1024;

export interface BackupApp {
  id: string;
  name: string;
  url: string;
  shortcut?: boolean;
  blockAds?: boolean;
  permissions?: Permissions;
  extraSites?: string[];
  spellcheck?: boolean;
  iconDataUrl?: string;
}
export interface BackupList { id: string; name: string; url: string; enabled: boolean; builtin?: boolean }
export interface Backup {
  format: typeof FORMAT;
  version: 1;
  createdAt: string;
  appVersion: string;
  apps: BackupApp[];
  lists: BackupList[];
  certChoices: Record<string, Record<string, string>>;
  prefs: Record<string, string>;
  settings: Settings;
}

const ICON_RE = /^data:image\/(?:png|svg\+xml);base64,[A-Za-z0-9+/=]+$/;
const PREF_RULES: Record<string, RegExp> = {
  lang: new RegExp(`^(?:${CODES.join("|")})$`),
  theme: /^(?:light|dark|custom)$/,
  accent: /^#[0-9a-fA-F]{6}$/,
  bg: /^#[0-9a-fA-F]{6}$/
};

// Only known interface settings with safe values are kept.
export function cleanPrefs(input: unknown): Record<string, string> {
  const prefs: Record<string, string> = {};
  const rp = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  for (const [k, rule] of Object.entries(PREF_RULES)) if (typeof rp[k] === "string" && rule.test(rp[k] as string)) prefs[k] = rp[k] as string;
  return prefs;
}

export function build(parts: { appVersion: string; apps: BackupApp[]; lists: BackupList[]; certChoices: Backup["certChoices"]; prefs: Record<string, string>; settings: Settings }): Backup {
  return { format: FORMAT, version: 1, createdAt: new Date().toISOString(), ...parts };
}

// Checks and rebuilds a backup read from disk. Nothing from the file is trusted: every field is validated again.
export function parse(text: string): Backup {
  if (text.length > MAX_BYTES) throw new Error("Backup file is too large");
  let raw: Record<string, unknown>;
  try { raw = JSON.parse(text) as Record<string, unknown>; } catch { throw new Error("Not a valid backup file"); }
  if (!raw || raw.format !== FORMAT) throw new Error("Not a WebAppStars backup");
  if (raw.version !== 1) throw new Error("Unsupported backup version");
  const str = (v: unknown, max: number): string => (typeof v === "string" ? v.slice(0, max) : "");

  const apps: BackupApp[] = [];
  const seen = new Set<string>();
  for (const a of (Array.isArray(raw.apps) ? raw.apps : []).slice(0, 200) as Array<Record<string, unknown>>) {
    const app: BackupApp = {
      id: str(a.id, 41), name: str(a.name, 80).trim(), url: str(a.url, 2000).trim(),
      shortcut: a.shortcut === true, blockAds: a.blockAds === true,
      permissions: resolvePermissions(a.permissions as Partial<Permissions> | undefined),
      extraSites: cleanSites(a.extraSites), spellcheck: a.spellcheck !== false
    };
    const probe: WebApp = { id: app.id, name: app.name, url: app.url };
    validate(probe); // throws on a bad id, name or address
    if (seen.has(app.id)) throw new Error(`Duplicate web app id: ${app.id}`);
    seen.add(app.id);
    if (typeof a.iconDataUrl === "string") {
      if (a.iconDataUrl.length > MAX_ICON || !ICON_RE.test(a.iconDataUrl)) throw new Error(`Invalid icon for ${app.id}`);
      app.iconDataUrl = a.iconDataUrl;
    }
    apps.push(app);
  }

  const lists: BackupList[] = [];
  for (const l of (Array.isArray(raw.lists) ? raw.lists : []).slice(0, 50) as Array<Record<string, unknown>>) {
    const id = str(l.id, 41), url = str(l.url, 2000);
    if (!validId(id) || !validUrl(url)) continue; // a bad list is skipped, not fatal
    lists.push({ id, name: str(l.name, 60).trim() || id, url, enabled: l.enabled === true, builtin: l.builtin === true });
  }

  const certChoices: Backup["certChoices"] = {};
  const cc = (raw.certChoices && typeof raw.certChoices === "object" ? raw.certChoices : {}) as Record<string, Record<string, unknown>>;
  for (const [appId, hosts] of Object.entries(cc)) {
    if (!seen.has(appId) || !hosts || typeof hosts !== "object") continue;
    for (const [host, fp] of Object.entries(hosts)) {
      if (typeof fp === "string" && /^[A-Za-z0-9:+/=_-]{8,200}$/.test(fp) && host.length <= 255) (certChoices[appId] ??= {})[host] = fp;
    }
  }

  const prefs = cleanPrefs(raw.prefs);

  return { format: FORMAT, version: 1, createdAt: str(raw.createdAt, 40), appVersion: str(raw.appVersion, 30), apps, lists, certChoices, prefs, settings: sanitizeSettings(raw.settings) };
}

export function defaultFileName(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `webappstars-backup-${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}.json`;
}
