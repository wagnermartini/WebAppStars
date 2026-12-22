import fs from "node:fs";
import path from "node:path";
import { configDir } from "./paths.js";

// Global settings shared by every web app (each web app is a separate process and reads them when it starts).
export interface Settings {
  downloads: { mode: "ask" | "auto"; folder: string; notify: boolean }; // folder "" means the system Downloads folder
  spellcheck: { languages: string[] }; // [] means the system language
}

export const DEFAULT_SETTINGS: Settings = {
  downloads: { mode: "ask", folder: "", notify: true },
  spellcheck: { languages: [] }
};

const file = () => path.join(configDir(), "settings.json");

export function sanitize(input: unknown): Settings {
  const i = (input && typeof input === "object" ? input : {}) as { downloads?: Record<string, unknown>; spellcheck?: Record<string, unknown> };
  const d = i.downloads ?? {};
  const langs = Array.isArray(i.spellcheck?.languages) ? (i.spellcheck!.languages as unknown[]) : [];
  return {
    downloads: {
      mode: d.mode === "auto" ? "auto" : "ask",
      folder: typeof d.folder === "string" && path.isAbsolute(d.folder) && d.folder.length < 1000 ? path.normalize(d.folder) : "",
      notify: d.notify !== false
    },
    spellcheck: { languages: langs.filter((l): l is string => typeof l === "string" && /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$/.test(l)).slice(0, 10) }
  };
}

export function load(): Settings {
  try {
    return sanitize(JSON.parse(fs.readFileSync(file(), "utf8")));
  } catch {
    return sanitize({});
  }
}

export function save(s: unknown): Settings {
  const clean = sanitize(s);
  fs.mkdirSync(path.dirname(file()), { recursive: true });
  fs.writeFileSync(file(), JSON.stringify(clean, null, 2));
  return clean;
}
