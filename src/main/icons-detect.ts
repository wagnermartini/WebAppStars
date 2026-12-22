// Pure helpers (no Electron) to find the best icon of a website. Network access lives in icons.ts.

export interface Candidate {
  url: string;
  size: number; // declared size in pixels, 0 when unknown
  kind: "apple" | "icon" | "manifest" | "favicon";
}

function attr(tag: string, name: string): string | undefined {
  const m = new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, "i").exec(tag);
  return m ? (m[2] ?? m[3] ?? m[4]) : undefined;
}

export function declaredSize(sizes: string | undefined): number {
  if (!sizes) return 0;
  if (/\bany\b/i.test(sizes)) return 512;
  let best = 0;
  for (const m of sizes.matchAll(/(\d+)\s*x\s*(\d+)/gi)) best = Math.max(best, Math.min(+m[1], +m[2]));
  return best;
}

function resolve(href: string | undefined, base: string): string | undefined {
  if (!href) return undefined;
  try {
    const u = new URL(href.trim(), base);
    return u.protocol === "http:" || u.protocol === "https:" ? u.toString() : undefined;
  } catch {
    return undefined;
  }
}

export function parseHtml(html: string, base: string): { candidates: Candidate[]; manifest?: string } {
  const candidates: Candidate[] = [];
  let manifest: string | undefined;
  for (const m of html.matchAll(/<link\b[^>]*>/gi)) {
    const tag = m[0];
    const rel = (attr(tag, "rel") ?? "").toLowerCase().split(/\s+/);
    const url = resolve(attr(tag, "href"), base);
    if (!url) continue;
    if (rel.includes("manifest")) manifest = url;
    else if (rel.some((r) => r.startsWith("apple-touch-icon")))
      candidates.push({ url, size: declaredSize(attr(tag, "sizes")) || 180, kind: "apple" });
    else if (rel.includes("icon") && !rel.includes("mask-icon"))
      candidates.push({ url, size: declaredSize(attr(tag, "sizes")), kind: "icon" });
  }
  return { candidates, manifest };
}

export function parseManifest(json: string, manifestUrl: string): Candidate[] {
  try {
    const icons = (JSON.parse(json) as { icons?: Array<{ src?: string; sizes?: string }> }).icons ?? [];
    const out: Candidate[] = [];
    for (const i of icons) {
      const url = resolve(i.src, manifestUrl);
      if (url) out.push({ url, size: declaredSize(i.sizes), kind: "manifest" });
    }
    return out;
  } catch {
    return [];
  }
}

export function defaultFavicon(base: string): Candidate {
  return { url: new URL("/favicon.ico", base).toString(), size: 0, kind: "favicon" };
}

// Prevents a website from making this app request addresses on the home network.
export function isAllowedHost(candidateUrl: string, appUrl: string): boolean {
  const c = new URL(candidateUrl);
  const a = new URL(appUrl);
  if (c.hostname === a.hostname) return true;
  const h = c.hostname.toLowerCase();
  if (h === "localhost" || h.endsWith(".local") || h.endsWith(".internal") || h.endsWith(".lan")) return false;
  if (/^[\d.]+$/.test(h) || h.includes(":") || h.startsWith("[")) return false; // IP literals
  return true;
}

const KIND_BONUS = { apple: 20, manifest: 10, icon: 0, favicon: -10 } as const;

// Largest first; apple touch icons and manifest icons win ties because they are designed as app icons.
export function rank(candidates: Candidate[]): Candidate[] {
  const seen = new Set<string>();
  return candidates
    .filter((c) => (seen.has(c.url) ? false : (seen.add(c.url), true)))
    .sort((x, y) => y.size + KIND_BONUS[y.kind] - (x.size + KIND_BONUS[x.kind]));
}

// Pages to try, in order, when the address itself has no usable icon (login pages, client certificate walls):
// the site root, then the parent domain and its www host. Only public host names are ever guessed.
export function fallbackPages(appUrl: string): string[] {
  const u = new URL(appUrl);
  const out = [appUrl];
  const add = (x: string) => { if (!out.includes(x)) out.push(x); };
  add(u.origin + "/");
  const h = u.hostname.toLowerCase();
  const labels = h.split(".");
  const isName = !/^[\d.]+$/.test(h) && !h.includes(":") && labels.length > 2 && !/\.(local|lan|internal)$/.test(h);
  if (isName) {
    const parent = labels.slice(-2).join(".");
    add(`${u.protocol}//${parent}/`);
    add(`${u.protocol}//www.${parent}/`);
  }
  return out;
}
