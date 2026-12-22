import { execFile } from "node:child_process";

// Unity LauncherEntry: the D-Bus signal that Ubuntu Dock, Dash to Dock and others read to draw a count on the app icon.
// Electron's own setBadgeCount only sends it when it detects Unity, so on GNOME we emit it ourselves with gdbus.
export function launcherArgs(appId: string, count: number): string[] {
  const n = Math.max(0, Math.floor(count));
  return [
    "emit", "--session",
    "--object-path", "/com/canonical/unity/launcherentry/1",
    "--signal", "com.canonical.Unity.LauncherEntry.Update",
    `application://webappstars-${appId}.desktop`,
    `{'count': <int64 ${n}>, 'count-visible': <${n > 0 ? "true" : "false"}>}`
  ];
}

export function setCount(appId: string, count: number): Promise<boolean> {
  return new Promise((resolve) => execFile("gdbus", launcherArgs(appId, count), { timeout: 5000 }, (err) => resolve(!err)));
}
