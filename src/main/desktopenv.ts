import crypto from "node:crypto";

// Which desktop environment and session type the user is running, from the standard XDG variables.
export type Family = "gnome" | "kde" | "xfce" | "cinnamon" | "mate" | "cosmic" | "lxqt" | "budgie" | "other";
export interface DesktopInfo { names: string[]; family: Family; session: "wayland" | "x11" | "unknown" }

export function detect(env: Record<string, string | undefined>): DesktopInfo {
  const names = (env.XDG_CURRENT_DESKTOP ?? env.DESKTOP_SESSION ?? "").split(":").map((s) => s.trim()).filter(Boolean);
  const has = (...keys: string[]) => names.some((n) => keys.includes(n.toLowerCase()));
  let family: Family = "other";
  if (has("cosmic")) family = "cosmic";
  else if (has("kde", "plasma")) family = "kde";
  else if (has("xfce")) family = "xfce";
  else if (has("x-cinnamon", "cinnamon")) family = "cinnamon";
  else if (has("mate")) family = "mate";
  else if (has("lxqt")) family = "lxqt";
  else if (has("budgie")) family = "budgie";
  else if (has("gnome", "ubuntu", "unity", "pop")) family = "gnome";
  const t = (env.XDG_SESSION_TYPE ?? "").toLowerCase();
  return { names, family, session: t === "wayland" ? "wayland" : t === "x11" ? "x11" : "unknown" };
}

// Launchers placed on the desktop are shown as "untrusted" until the file manager is told to trust them.
// Each desktop keeps that mark in a different place. Returns the `gio` arguments to run for a shortcut file.
export function shortcutTrust(family: Family, file: string, content: string): string[][] {
  switch (family) {
    case "kde":
    case "lxqt":
      return []; // the executable bit is enough
    case "xfce": {
      const sum = crypto.createHash("sha256").update(content).digest("hex");
      return [["set", file, "metadata::xfce-exe-checksum", sum], ["set", file, "metadata::trusted", "true"]];
    }
    default:
      return [["set", file, "metadata::trusted", "true"]]; // GNOME, Cinnamon, MATE, Budgie, COSMIC and others
  }
}

// Removes what would identify the person from a text: the home folder path and the user name.
export function redact(text: string, home: string, user: string): string {
  let out = home ? text.split(home).join("~") : text;
  if (user) out = out.split(user).join("<user>");
  return out;
}
