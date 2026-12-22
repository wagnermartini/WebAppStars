import fs from "node:fs";
import path from "node:path";
import { configDir } from "./paths.js";
import { auditWrite } from "./audit.js";

// Remembered client certificate choice per web app and per host. Only the public
// fingerprint is stored, never key material.
type Choices = Record<string, Record<string, string>>;

function file(): string {
  return path.join(configDir(), "cert-choices.json");
}

function load(): Choices {
  try {
    return JSON.parse(fs.readFileSync(file(), "utf8")) as Choices;
  } catch {
    return {};
  }
}

export function getChoice(appId: string, host: string): string | undefined {
  return load()[appId]?.[host];
}

export function setChoice(appId: string, host: string, fingerprint: string): void {
  const all = load();
  (all[appId] ??= {})[host] = fingerprint;
  fs.mkdirSync(path.dirname(file()), { recursive: true });
  fs.writeFileSync(file(), JSON.stringify(all, null, 2), { mode: 0o600 });
  auditWrite("certificate.remember", "Allowed", appId);
}

export function forget(appId: string): void {
  const all = load();
  delete all[appId];
  fs.mkdirSync(path.dirname(file()), { recursive: true });
  fs.writeFileSync(file(), JSON.stringify(all, null, 2), { mode: 0o600 });
  auditWrite("certificate.forget", "Allowed", appId);
}

export interface CertLike {
  fingerprint: string;
  subjectName: string;
}

// Picks the certificate to present: the remembered one if still available,
// the only one if there is a single candidate, otherwise undefined (ask the user).
export function pick(appId: string, host: string, list: CertLike[]): CertLike | undefined {
  const saved = getChoice(appId, host);
  const remembered = saved ? list.find((c) => c.fingerprint === saved) : undefined;
  if (remembered) return remembered;
  return list.length === 1 ? list[0] : undefined;
}

// Backup and restore of the remembered choices (public fingerprints only).
export function exportChoices(): Choices {
  return load();
}

export function importChoices(choices: Choices): void {
  const all = load();
  for (const [appId, hosts] of Object.entries(choices)) for (const [host, fp] of Object.entries(hosts)) (all[appId] ??= {})[host] = fp;
  fs.mkdirSync(path.dirname(file()), { recursive: true });
  fs.writeFileSync(file(), JSON.stringify(all, null, 2), { mode: 0o600 });
}
