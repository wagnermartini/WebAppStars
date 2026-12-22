const { app, BrowserWindow } = require("electron");
const fs = require("node:fs");
app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  const w = new BrowserWindow({ width: 512, height: 512, show: false, useContentSize: true, transparent: true, frame: false, webPreferences: { offscreen: true } });
  const svg = fs.readFileSync("/app/build/icon.svg", "utf8");
  await w.loadURL("data:text/html," + encodeURIComponent(`<body style="margin:0;background:transparent">${svg.replace("<svg ", '<svg width="512" height="512" ')}</body>`));
  await new Promise((r) => setTimeout(r, 500));
  fs.writeFileSync("/app/build/icon.png", (await w.webContents.capturePage()).toPNG());
  app.exit(0);
});
