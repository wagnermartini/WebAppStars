import fs from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";
import { nativeImage } from "electron";
import { dataHome } from "./paths.js";
import { auditWrite } from "./audit.js";
import * as d from "./icons-detect.js";

const MAX_BYTES = 2 * 1024 * 1024;
const SIZES = [48, 128, 256];

export interface IconChoice {
  dataUrl: string; // PNG or SVG as data URL for the preview
  source: string;
  pixels: number;
}

async function get(url: string, accept: string): Promise<{ type: string; body: Buffer } | undefined> {
  try {
    const r = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(8000), headers: { accept, "user-agent": "WebAppStars" } });
    if (!r.ok || !/^https?:$/.test(new URL(r.url).protocol)) return undefined;
    const body = Buffer.from(await r.arrayBuffer());
    if (body.length === 0 || body.length > MAX_BYTES) return undefined;
    return { type: r.headers.get("content-type") ?? "", body };
  } catch {
    return undefined;
  }
}

function isSvg(b: Buffer, type: string): boolean {
  return /svg/i.test(type) || b.subarray(0, 512).toString("utf8").includes("<svg");
}

function toChoice(b: Buffer, type: string, source: string): IconChoice | undefined {
  if (isSvg(b, type)) return { dataUrl: "data:image/svg+xml;base64," + b.toString("base64"), source, pixels: 512 };
  const img = nativeImage.createFromBuffer(b);
  if (img.isEmpty()) return undefined;
  const { width, height } = img.getSize();
  const png = img.toPNG();
  return { dataUrl: "data:image/png;base64," + png.toString("base64"), source, pixels: Math.min(width, height) };
}

async function detectFromPage(pageUrl: string): Promise<IconChoice[]> {
  const page = await get(pageUrl, "text/html");
  let cands: d.Candidate[] = [];
  if (page) {
    const parsed = d.parseHtml(page.body.toString("utf8"), pageUrl);
    cands = parsed.candidates;
    if (parsed.manifest && d.isAllowedHost(parsed.manifest, pageUrl)) {
      const m = await get(parsed.manifest, "application/json");
      if (m) cands.push(...d.parseManifest(m.body.toString("utf8"), parsed.manifest));
    }
  }
  cands.push(d.defaultFavicon(pageUrl));
  const ranked = d.rank(cands.filter((c) => d.isAllowedHost(c.url, pageUrl))).slice(0, 8);
  const out: IconChoice[] = [];
  for (const c of ranked) {
    const r = await get(c.url, "image/*");
    const choice = r && toChoice(r.body, r.type, c.url);
    if (choice) out.push(choice);
  }
  return out.sort((a, b) => b.pixels - a.pixels);
}

// Visits the page and, when it has no icon (login page, client certificate wall), the site root and parent domain.
export async function detect(appUrl: string): Promise<IconChoice[]> {
  let out: IconChoice[] = [];
  for (const page of d.fallbackPages(appUrl)) {
    out = await detectFromPage(page);
    if (out.length) break;
  }
  auditWrite("icon.detect", out.length ? "Allowed" : "Error", undefined, out.length ? undefined : "No icon found");
  return out;
}

export function fromFile(file: string): IconChoice | undefined {
  const b = fs.readFileSync(file);
  if (b.length > MAX_BYTES) return undefined;
  return toChoice(b, path.extname(file) === ".svg" ? "image/svg+xml" : "", file);
}

function iconBase(id: string): string {
  return `webappstars-${id}`;
}

export function iconDir(): string {
  return path.join(dataHome(), "icons", "hicolor");
}

// Returns the absolute icon path to use in the .desktop file and the window.
export function install(id: string, dataUrl: string): string {
  const [head, b64] = dataUrl.split(",");
  const buf = Buffer.from(b64, "base64");
  const name = iconBase(id);
  remove(id);
  let main: string;
  if (head.includes("svg")) {
    const dir = path.join(iconDir(), "scalable", "apps");
    fs.mkdirSync(dir, { recursive: true });
    main = path.join(dir, name + ".svg");
    fs.writeFileSync(main, buf);
  } else {
    const src = nativeImage.createFromBuffer(buf);
    main = "";
    for (const s of SIZES) {
      const dir = path.join(iconDir(), `${s}x${s}`, "apps");
      fs.mkdirSync(dir, { recursive: true });
      const f = path.join(dir, name + ".png");
      fs.writeFileSync(f, src.resize({ width: s, height: s, quality: "best" }).toPNG());
      main = f;
    }
  }
  execFile("gtk-update-icon-cache", ["-q", "-t", "-f", iconDir()], () => undefined); // optional, ignore errors
  auditWrite("icon.install", "Allowed", id);
  return main;
}

export function remove(id: string): void {
  const name = iconBase(id);
  for (const s of [...SIZES.map((x) => `${x}x${x}`), "scalable"])
    for (const ext of ["png", "svg"]) fs.rmSync(path.join(iconDir(), s, "apps", `${name}.${ext}`), { force: true });
}
