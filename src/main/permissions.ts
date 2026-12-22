// Per web app permissions. Everything not listed here is always denied (screen capture, MIDI, USB, and so on).
export interface Permissions {
  notifications: boolean;
  fullscreen: boolean;
  camera: boolean;
  microphone: boolean;
  location: boolean;
  clipboard: boolean; // reading the clipboard; copying after a click is always allowed
  screen: boolean; // screen sharing (getDisplayMedia)
}

export const DEFAULTS: Permissions = { notifications: true, fullscreen: true, camera: false, microphone: false, location: false, clipboard: false, screen: false };
export const KEYS = Object.keys(DEFAULTS) as Array<keyof Permissions>;

export function resolve(p?: Partial<Permissions> | null): Permissions {
  const out = { ...DEFAULTS };
  for (const k of KEYS) if (typeof p?.[k] === "boolean") out[k] = p[k] as boolean;
  return out;
}

// mediaTypes comes from Electron: "video" is the camera, "audio" the microphone.
export function decide(permission: string, mediaTypes: string[] | undefined, p: Permissions): boolean {
  switch (permission) {
    case "notifications": return p.notifications;
    case "fullscreen": return p.fullscreen;
    case "geolocation": return p.location;
    case "clipboard-read": return p.clipboard;
    case "display-capture": return p.screen;
    case "clipboard-sanitized-write": return true;
    case "media": {
      const types = mediaTypes && mediaTypes.length ? mediaTypes : ["video", "audio"];
      return types.every((t) => (t === "video" ? p.camera : t === "audio" ? p.microphone : false));
    }
    default: return false;
  }
}
