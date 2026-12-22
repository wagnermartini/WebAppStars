import { app, shell } from "electron";
import fs from "node:fs";
import path from "node:path";

export const REPO_URL = "https://github.com/wagnermartini/WebAppStars";
export const LINKS: Record<string, string> = {
  repo: REPO_URL,
  issues: `${REPO_URL}/issues`,
  releases: `${REPO_URL}/releases`,
  license: `${REPO_URL}/blob/main/LICENSE`
};

// The version comes from the app's own package.json, so it is right however the app was started.
export function version(): string {
  try {
    const v = (JSON.parse(fs.readFileSync(path.join(app.getAppPath(), "package.json"), "utf8")) as { version?: string }).version;
    if (v) return v;
  } catch { /* fall back below */ }
  return app.getVersion();
}

export function info(): { version: string; electron: string; chromium: string; license: string; repo: string } {
  return { version: version(), electron: process.versions.electron, chromium: process.versions.chrome, license: "MIT", repo: REPO_URL };
}

// Only the fixed project links can be opened from the manager, never an address sent by the page.
export function openLink(key: string): boolean {
  const url = LINKS[key];
  if (!url) return false;
  void shell.openExternal(url);
  return true;
}
