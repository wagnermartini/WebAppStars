// Real check: a page asks for element fullscreen (as YouTube does); the window must actually enter fullscreen.
const { app } = require("electron");
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
app.setAppPath(path.join(__dirname, ".."));
process.argv.push("--app", "fs");
const cfg = path.join(process.env.XDG_CONFIG_HOME, "WebAppStars");
fs.mkdirSync(cfg, { recursive: true });
fs.writeFileSync(path.join(cfg, "apps.json"), JSON.stringify([{ id: "fs", name: "Fs", url: "http://127.0.0.1:8095/" }]));
http.createServer((q, r) => { r.setHeader("content-type", "text/html"); r.end('<title>fs</title><div id="v">video</div>'); }).listen(8095, "127.0.0.1");
app.on("browser-window-created", (_e, w) => w.webContents.on("did-finish-load", async () => {
  const js = (c) => w.webContents.executeJavaScript(c, true); // true = as if the user clicked
  try { await js('document.getElementById("v").requestFullscreen()'); } catch (e) { console.log("REQUEST ERROR " + e.message); }
  await new Promise((r) => setTimeout(r, 1500));
  const inDoc = await js("document.fullscreenElement !== null");
  console.log("FULLSCREEN-CHECK document=" + inDoc + " window=" + w.isFullScreen());
  app.exit(inDoc && w.isFullScreen() ? 0 : 1);
}));
setTimeout(() => { console.log("FULLSCREEN-CHECK timeout"); app.exit(1); }, 20000);
require("../dist/src/main/index.js");
