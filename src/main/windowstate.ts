import fs from "node:fs";
import path from "node:path";
import type { BrowserWindow } from "electron";

export interface WindowState {
  width: number;
  height: number;
  x?: number;
  y?: number;
  maximized?: boolean;
}
export interface Area { x: number; y: number; width: number; height: number }

const MIN = 300;

// Pure: makes a saved state safe to use. Sizes are bounded; a position is kept only when the window
// is still mostly visible on one of the current screens (a monitor may have been unplugged).
export function fit(saved: Partial<WindowState> | undefined, fallback: { width: number; height: number }, areas: Area[]): WindowState {
  const n = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
  const s = saved ?? {};
  const biggest = areas.reduce((m, a) => ({ width: Math.max(m.width, a.width), height: Math.max(m.height, a.height) }), { width: 0, height: 0 });
  const bound = (v: unknown, def: number, max: number) => Math.max(MIN, Math.min(n(v) ? v : def, max > 0 ? max : 10000));
  const out: WindowState = {
    width: bound(s.width, fallback.width, biggest.width),
    height: bound(s.height, fallback.height, biggest.height),
    maximized: s.maximized === true
  };
  if (n(s.x) && n(s.y)) {
    const x = s.x, y = s.y;
    const visible = areas.some((a) => {
      const w = Math.min(x + out.width, a.x + a.width) - Math.max(x, a.x);
      const h = Math.min(y + out.height, a.y + a.height) - Math.max(y, a.y);
      return w >= Math.min(out.width, 200) && h >= Math.min(out.height, 100);
    });
    if (visible) { out.x = x; out.y = y; }
  }
  return out;
}

export function load(file: string): Partial<WindowState> | undefined {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")) as Partial<WindowState>;
  } catch {
    return undefined;
  }
}

function save(file: string, s: WindowState): void {
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(s));
  } catch { /* losing the window size is not worth an error dialog */ }
}

// Remembers size, position and maximized state of a window across runs.
export function track(win: BrowserWindow, file: string): void {
  let timer: NodeJS.Timeout | undefined;
  let last: WindowState = { width: win.getSize()[0], height: win.getSize()[1] };
  const snapshot = () => {
    if (win.isDestroyed()) return;
    const maximized = win.isMaximized();
    if (win.isMinimized() || win.isFullScreen()) return;
    const b = win.getNormalBounds(); // the restored size, even while maximized
    last = { width: b.width, height: b.height, x: b.x, y: b.y, maximized };
  };
  const later = () => { clearTimeout(timer); timer = setTimeout(() => { snapshot(); save(file, last); }, 500); };
  win.on("resize", later);
  win.on("move", later);
  win.on("maximize", later);
  win.on("unmaximize", later);
  win.on("close", () => { clearTimeout(timer); snapshot(); save(file, last); });
}
