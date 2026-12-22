import fs from "node:fs";
import path from "node:path";
import { configDir } from "./paths.js";
import type { Permissions } from "./permissions.js";
import { auditWrite } from "./audit.js";

export interface WebApp {
  id: string;
  name: string;
  url: string;
  icon?: string;
  shortcut?: boolean;
  blockAds?: boolean;
  permissions?: Partial<Permissions>;
  spellcheck?: boolean; // default on
  extraSites?: string[]; // extra sites kept inside the window (sign in providers and so on)
}

const ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,40}$/;

function file(): string {
  return path.join(configDir(), "apps.json");
}

export function validate(app: WebApp): void {
  if (!ID_PATTERN.test(app.id)) throw new Error("Invalid id");
  if (!app.name.trim()) throw new Error("Name is required");
  const u = new URL(app.url);
  if (u.protocol !== "https:" && u.protocol !== "http:") throw new Error("Only http and https URLs are allowed");
  if (u.username || u.password) throw new Error("URLs with credentials are not allowed");
}

export function list(): WebApp[] {
  try {
    return JSON.parse(fs.readFileSync(file(), "utf8")) as WebApp[];
  } catch {
    return [];
  }
}

export function get(id: string): WebApp | undefined {
  return list().find((a) => a.id === id);
}

export function save(app: WebApp): void {
  try {
    validate(app);
    const apps = list().filter((a) => a.id !== app.id);
    apps.push(app);
    fs.mkdirSync(path.dirname(file()), { recursive: true });
    fs.writeFileSync(file(), JSON.stringify(apps, null, 2));
    auditWrite("webapp.save", "Allowed", app.id);
  } catch (e) {
    auditWrite("webapp.save", "Error", app.id, (e as Error).message);
    throw e;
  }
}

export function remove(id: string): void {
  fs.writeFileSync(file(), JSON.stringify(list().filter((a) => a.id !== id), null, 2));
  auditWrite("webapp.remove", "Allowed", id);
}
