import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { auditWrite } from "./audit.js";

// Chromium (and so Electron) reads client certificates from the shared NSS database of the user.
// We import into it with the NSS tools (pk12util, certutil): found on PATH, or bundled in the AppImage.
export function dbDir(): string {
  return path.join(process.env.HOME ?? os.homedir(), ".pki", "nssdb");
}
const db = () => "sql:" + dbDir();

// Tools of the system are preferred: they always match the system's NSS libraries. The copy shipped in the AppImage is a
// self-contained fallback (tools plus their own NSS libraries), used with LD_LIBRARY_PATH so it works on any system.
export function bundledDir(): string {
  return path.join(process.resourcesPath ?? "", "nss");
}

export function toolPath(name: string): string | undefined {
  for (const dir of (process.env.PATH ?? "").split(":")) {
    const f = path.join(dir, name);
    if (dir && fs.existsSync(f)) return f;
  }
  const bundled = path.join(bundledDir(), name);
  return fs.existsSync(bundled) ? bundled : undefined;
}

function run(tool: string, args: string[]): Promise<{ ok: boolean; out: string }> {
  const bin = toolPath(tool);
  if (!bin) return Promise.resolve({ ok: false, out: `missing:${tool}` });
  const env = bin.startsWith(bundledDir() + path.sep)
    ? { ...process.env, LD_LIBRARY_PATH: [bundledDir(), process.env.LD_LIBRARY_PATH].filter(Boolean).join(":") }
    : process.env;
  return new Promise((resolve) =>
    execFile(bin, args, { timeout: 30000, env }, (err, stdout, stderr) => resolve({ ok: !err, out: String(stdout) + String(stderr) })));
}

async function ensureDb(): Promise<boolean> {
  if (fs.existsSync(path.join(dbDir(), "cert9.db"))) return true;
  fs.mkdirSync(dbDir(), { recursive: true, mode: 0o700 });
  return (await run("certutil", ["-N", "-d", db(), "--empty-password"])).ok;
}

export function parseList(out: string): string[] {
  // certutil -L lines look like: "Nickname with spaces      u,u,u"; user certificates have a "u" in the trust flags.
  const names: string[] = [];
  for (const line of out.split("\n")) {
    const m = /^(.*\S)\s+([A-Za-z]*,[A-Za-z]*,[A-Za-z]*)\s*$/.exec(line);
    if (m && m[2].includes("u")) names.push(m[1].trim());
  }
  return names;
}

// Names of certificates that have a private key: "certutil -K" lines look like "< 0> rsa  3b2f...  Nickname".
export function parseKeys(out: string): string[] {
  const names: string[] = [];
  for (const line of out.split("\n")) {
    const m = /^<\s*\d+>\s+\S+\s+[0-9a-f]{8,}\s+(.+?)\s*$/i.exec(line);
    if (m) names.push(m[1]);
  }
  return names;
}

export interface CertList {
  names: string[]; // client certificates: marked as user certificates or having a private key
  dir: string;
  total: number; // all certificates in the store
  error?: "no-store" | "missing-tool" | "failed";
  detail?: string; // first line of the tool's error, never contains secrets
}

export async function listDetailed(): Promise<CertList> {
  const dir = dbDir();
  const done = (r: CertList): CertList => {
    auditWrite("certificate.list", r.error ? "Error" : "Allowed", undefined, r.error ? `${r.error}${r.detail ? ": " + r.detail : ""}` : `${r.total} certificates, ${r.names.length} for client use`);
    return r;
  };
  if (!fs.existsSync(path.join(dir, "cert9.db"))) return done({ names: [], dir, total: 0, error: "no-store" });
  if (!toolPath("certutil")) return done({ names: [], dir, total: 0, error: "missing-tool" });
  const l = await run("certutil", ["-L", "-d", db()]);
  if (!l.ok) return done({ names: [], dir, total: 0, error: "failed", detail: l.out.split("\n")[0].slice(0, 160) });
  const all = l.out.split("\n").filter((x) => /\s[A-Za-z]*,[A-Za-z]*,[A-Za-z]*\s*$/.test(x)).length;
  const k = await run("certutil", ["-K", "-d", db()]);
  const names = [...new Set([...parseList(l.out), ...(k.ok ? parseKeys(k.out).filter((n) => l.out.includes(n)) : [])])];
  return done({ names, dir, total: all });
}

export async function list(): Promise<string[]> {
  return (await listDetailed()).names;
}

export interface ImportResult { ok: boolean; reason?: "missing-tool" | "wrong-password" | "failed" }

// The password only lives in a 0600 temporary file for the duration of the import. It is never logged or audited.
export async function importP12(file: string, password: string): Promise<ImportResult> {
  if (!toolPath("pk12util") || !toolPath("certutil")) {
    auditWrite("certificate.import", "Error", undefined, "NSS tools not found");
    return { ok: false, reason: "missing-tool" };
  }
  if (!(await ensureDb())) {
    auditWrite("certificate.import", "Error", undefined, "Could not prepare the certificate database");
    return { ok: false, reason: "failed" };
  }
  const dir = fs.mkdtempSync(path.join(process.env.XDG_RUNTIME_DIR ?? os.tmpdir(), "wasp-"));
  const pw = path.join(dir, "pw");
  try {
    fs.writeFileSync(pw, password, { mode: 0o600 });
    const r = await run("pk12util", ["-i", file, "-d", db(), "-w", pw]);
    if (r.ok) {
      auditWrite("certificate.import", "Allowed");
      return { ok: true };
    }
    const wrong = /password|decrypt|MAC/i.test(r.out);
    auditWrite("certificate.import", "Error", undefined, wrong ? "Wrong password" : "Import failed");
    return { ok: false, reason: wrong ? "wrong-password" : "failed" };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

export async function removeCert(nickname: string): Promise<boolean> {
  const r = await run("certutil", ["-F", "-n", nickname, "-d", db()]); // removes the key
  const c = await run("certutil", ["-D", "-n", nickname, "-d", db()]);
  auditWrite("certificate.delete", r.ok || c.ok ? "Allowed" : "Error");
  return r.ok || c.ok;
}
