import fs from "node:fs";
import path from "node:path";

// Request filtering from filter lists. Supported syntax (a safe subset of Adblock Plus and hosts files):
//   ||example.com^        block the domain and its subdomains
//   @@||example.com^      exception (always wins over a block rule)
//   0.0.0.0 example.com   hosts file line
//   ! comment, # comment, [Adblock Plus 2.0] header
// Rules with options other than $third-party, and cosmetic or path rules, are ignored.
export class Blocker {
  private blocked = new Set<string>();
  private allowed = new Set<string>();
  rules = 0;

  addList(text: string): void {
    for (const raw of text.split(/\r?\n/)) {
      const line = raw.trim();
      if (!line || line.startsWith("!") || line.startsWith("#") || line.startsWith("[")) continue;
      const hosts = /^(?:0\.0\.0\.0|127\.0\.0\.1)\s+([a-z0-9.-]+)$/i.exec(line);
      if (hosts) { this.add(this.blocked, hosts[1]); continue; }
      const abp = /^(@@)?\|\|([a-z0-9.-]+)\^(\$third-party)?$/i.exec(line);
      if (abp) this.add(abp[1] ? this.allowed : this.blocked, abp[2]);
    }
  }

  private add(set: Set<string>, host: string): void {
    const h = host.toLowerCase().replace(/\.$/, "");
    if (!h.includes(".") || set.has(h)) return;
    set.add(h);
    this.rules++;
  }

  private matches(set: Set<string>, host: string): boolean {
    const parts = host.toLowerCase().split(".");
    for (let i = 0; i < parts.length - 1; i++) if (set.has(parts.slice(i).join("."))) return true;
    return false;
  }

  // First party requests (same registrable host as the web app) are never blocked.
  shouldBlock(requestUrl: string, appUrl: string): boolean {
    let req: URL, base: URL;
    try { req = new URL(requestUrl); base = new URL(appUrl); } catch { return false; }
    if (req.protocol !== "http:" && req.protocol !== "https:") return false;
    const host = req.hostname;
    if (host === base.hostname || host.endsWith("." + base.hostname) || base.hostname.endsWith("." + host)) return false;
    if (this.matches(this.allowed, host)) return false;
    return this.matches(this.blocked, host);
  }
}

// Loads the bundled list, any *.txt list the user dropped in the config folder, and the downloaded lists enabled in Settings.
export function loadBlocker(bundledDir: string, userDir: string, extraFiles: string[] = []): Blocker {
  const b = new Blocker();
  for (const f of extraFiles) { try { b.addList(fs.readFileSync(f, "utf8")); } catch { /* a missing list is skipped */ } }
  for (const dir of [bundledDir, userDir]) {
    let names: string[] = [];
    try { names = fs.readdirSync(dir).filter((n) => n.endsWith(".txt")).sort(); } catch { /* folder is optional */ }
    for (const n of names) b.addList(fs.readFileSync(path.join(dir, n), "utf8"));
  }
  return b;
}
