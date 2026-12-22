import fs from "node:fs";
import * as registry from "./registry.js";
import * as appops from "./appops.js";
import * as blocklists from "./blocklists.js";
import * as certs from "./certs.js";
import * as backup from "./backup.js";
import * as appSettings from "./settings.js";
import { auditWrite } from "./audit.js";

function iconDataUrl(file?: string): string | undefined {
  if (!file || !fs.existsSync(file)) return undefined;
  const b = fs.readFileSync(file);
  return `data:image/${file.endsWith(".svg") ? "svg+xml" : "png"};base64,${b.toString("base64")}`;
}

export function collect(appVersion: string, prefs: Record<string, string>): backup.Backup {
  const apps = registry.list().map((a) => ({
    id: a.id, name: a.name, url: a.url, shortcut: !!a.shortcut, blockAds: !!a.blockAds,
    permissions: a.permissions as backup.BackupApp["permissions"], extraSites: a.extraSites ?? [], spellcheck: a.spellcheck !== false, iconDataUrl: iconDataUrl(a.icon)
  }));
  const lists = blocklists.list().map((l) => ({ id: l.id, name: l.name, url: l.url, enabled: l.enabled, builtin: !!l.builtin }));
  return backup.build({ appVersion, apps, lists, certChoices: certs.exportChoices(), prefs, settings: appSettings.load() });
}

export function writeBackup(file: string, b: backup.Backup): void {
  fs.writeFileSync(file, JSON.stringify(b, null, 2), { mode: 0o600 });
  auditWrite("backup.export", "Allowed", undefined, `${b.apps.length} web apps`);
}

export function readBackup(file: string): backup.Backup {
  if (fs.statSync(file).size > backup.MAX_BYTES) throw new Error("Backup file is too large");
  return backup.parse(fs.readFileSync(file, "utf8"));
}

// Applies a backup on this machine. "replace" first removes every current web app (with its saved session).
export function restore(b: backup.Backup, mode: "merge" | "replace", exec: string[]): { apps: number; lists: number } {
  try {
    if (mode === "replace") for (const a of registry.list()) appops.removeApp(a.id);
    for (const a of b.apps) {
      const existing = registry.get(a.id);
      appops.installApp(
        { id: a.id, name: a.name, url: a.url, icon: existing?.icon, shortcut: a.shortcut, blockAds: a.blockAds, permissions: a.permissions, extraSites: a.extraSites, spellcheck: a.spellcheck },
        a.iconDataUrl ?? null, exec
      );
    }
    let lists = 0;
    for (const l of b.lists) {
      let target = blocklists.list().find((x) => x.id === l.id && x.builtin) ?? blocklists.list().find((x) => x.url === l.url);
      if (!target && !l.builtin) { try { target = blocklists.add(l.name, l.url); } catch { continue; } }
      if (!target) continue;
      blocklists.setEnabled(target.id, l.enabled);
      lists++;
    }
    certs.importChoices(b.certChoices);
    // A download folder from another machine is only kept when it exists here.
    const st = b.settings;
    if (st.downloads.folder && !fs.existsSync(st.downloads.folder)) st.downloads.folder = "";
    appSettings.save(st);
    // Fetch the lists in the background so blocking works as soon as the web apps start.
    void (async () => { for (const l of blocklists.list()) if (l.enabled && l.url) await blocklists.update(l.id).catch(() => undefined); })();
    auditWrite("backup.restore", "Allowed", undefined, `${mode}: ${b.apps.length} web apps`);
    return { apps: b.apps.length, lists };
  } catch (e) {
    auditWrite("backup.restore", "Error", undefined, (e as Error).message);
    throw e;
  }
}
