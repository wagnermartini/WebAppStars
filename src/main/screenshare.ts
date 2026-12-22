import { desktopCapturer, dialog, BrowserWindow } from "electron";
import { auditWrite } from "./audit.js";
import { strings } from "./controls.js";

// Screen sharing (getDisplayMedia). On Wayland the system portal shows its own picker and returns the chosen
// source; on X11 we list the screens and windows in a small dialog.
export function enableScreenSharing(ses: Electron.Session, appId: string, allowed: boolean, parent: () => BrowserWindow | undefined): void {
  ses.setDisplayMediaRequestHandler(async (_request, callback) => {
    if (!allowed) {
      auditWrite("permission.screen", "Denied", appId);
      callback({});
      return;
    }
    try {
      const sources = await desktopCapturer.getSources({ types: ["screen", "window"], thumbnailSize: { width: 0, height: 0 } });
      if (sources.length === 0) throw new Error("No sources");
      let chosen = sources[0];
      if (sources.length > 1 && process.env.XDG_SESSION_TYPE !== "wayland") {
        const t = strings();
        const win = parent();
        const labels = sources.slice(0, 12).map((s) => s.name.slice(0, 60));
        const opts: Electron.MessageBoxOptions = { type: "question", message: t["screen.choose"] ?? "Choose what to share", buttons: [...labels, t["form.cancel"] ?? "Cancel"], cancelId: labels.length };
        const idx = win ? dialog.showMessageBoxSync(win, opts) : dialog.showMessageBoxSync(opts);
        if (idx >= labels.length) {
          auditWrite("permission.screen", "Denied", appId, "Cancelled by user");
          callback({});
          return;
        }
        chosen = sources[idx];
      }
      auditWrite("permission.screen", "Allowed", appId);
      callback({ video: chosen });
    } catch (e) {
      auditWrite("permission.screen", "Error", appId, (e as Error).message);
      callback({});
    }
  });
}
