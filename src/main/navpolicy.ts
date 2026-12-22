// Decides which addresses stay inside the web app window and which go to the system browser.

function labels(host: string): string[] {
  return host.toLowerCase().split(".");
}

// Same site: the same host, or hosts sharing the last two labels (chat.example.com and auth.example.com).
// IP addresses and single label hosts only match themselves.
export function sameSite(a: string, b: string): boolean {
  const ha = new URL(a).hostname, hb = new URL(b).hostname;
  if (ha === hb) return true;
  const isIp = (h: string) => /^[\d.]+$/.test(h) || h.includes(":");
  if (isIp(ha) || isIp(hb)) return false;
  const la = labels(ha), lb = labels(hb);
  if (la.length < 2 || lb.length < 2) return false;
  return la.slice(-2).join(".") === lb.slice(-2).join(".");
}

export function isWeb(url: string): boolean {
  try {
    const p = new URL(url).protocol;
    return p === "http:" || p === "https:";
  } catch {
    return false;
  }
}

// Well known sign in hosts. A web app window may be sent there by its own "Sign in" link.
// They are exact hosts on purpose: a whole company domain would trap ordinary links inside the window.
export const LOGIN_HOSTS = [
  "accounts.google.com", "accounts.youtube.com", "myaccount.google.com",
  "login.microsoftonline.com", "login.live.com",
  "appleid.apple.com", "idmsa.apple.com"
];

export function hostMatches(url: string, domains: string[]): boolean {
  const h = new URL(url).hostname.toLowerCase();
  return domains.some((d) => h === d || h.endsWith("." + d));
}

// Turns what the user typed (one site per line, maybe with https:// or a path) into clean host names.
export function cleanSites(input: unknown): string[] {
  const lines = Array.isArray(input) ? input : String(input ?? "").split(/[\s,;]+/);
  const out: string[] = [];
  for (const raw of lines) {
    const h = String(raw).trim().toLowerCase().replace(/^[a-z]+:\/\//, "").replace(/[/?#].*$/, "").replace(/:\d+$/, "").replace(/^\*\./, "");
    if (/^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/.test(h) && (h.includes(".") || h === "localhost") && !out.includes(h)) out.push(h);
  }
  return out.slice(0, 20);
}

// Main window navigation: the web app's own site, the sign in hosts above and the sites the user listed stay in the window.
export function stayInWindow(url: string, appUrl: string, extra: string[]): boolean {
  return isWeb(url) && (sameSite(url, appUrl) || hostMatches(url, extra) || hostMatches(url, LOGIN_HOSTS));
}

export type OpenDecision = "popup" | "window" | "external" | "deny";

// window.open with window features (a popup, used by login flows such as OAuth) stays inside the app
// with the same session, so the page can talk back to its opener. Plain links to other sites open in the browser.
export function decideOpen(url: string, appUrl: string, features: string, disposition: string, extra: string[] = []): OpenDecision {
  if (!isWeb(url)) return "deny";
  if (features !== "" || disposition === "new-window") return "popup";
  return sameSite(url, appUrl) || hostMatches(url, extra) ? "window" : "external";
}
