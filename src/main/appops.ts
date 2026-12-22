import fs from "node:fs";
import path from "node:path";
import { configDir } from "./paths.js";
import * as registry from "./registry.js";
import * as desktop from "./desktop.js";
import * as icons from "./icons.js";

// Create or update a web app on this machine: icon, registry entry and the menu entry.
export function installApp(app: registry.WebApp, iconDataUrl: string | null, exec: string[]): void {
  registry.validate(app);
  if (iconDataUrl) app.icon = icons.install(app.id, iconDataUrl);
  registry.save(app);
  desktop.install(app, exec, app.icon, app.shortcut);
}

// Remove a web app and everything it left behind, including its saved session.
export function removeApp(id: string): void {
  const a = registry.get(id);
  if (!a) return;
  desktop.uninstall(a);
  icons.remove(a.id);
  registry.remove(a.id);
  fs.rmSync(path.join(configDir(), "profiles", a.id), { recursive: true, force: true });
}
