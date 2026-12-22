// Real check: Alt+Left goes back, Alt+Right forward, Ctrl+Plus zooms.
const { app } = require("electron");
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
app.setAppPath(path.join(__dirname, ".."));
process.argv.push("--app", "ctl");
const cfg = path.join(process.env.XDG_CONFIG_HOME, "WebAppStars");
fs.mkdirSync(cfg, { recursive: true });
fs.writeFileSync(path.join(cfg, "apps.json"), JSON.stringify([{ id: "ctl", name: "Ctl", url: "http://127.0.0.1:8090/" }]));
const esc = (t) => t.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
http.createServer((q, r) => { r.setHeader("content-type", "text/html"); r.end(`<title>${esc(q.url)}</title>${esc(q.url)}`); }).listen(8090, "127.0.0.1");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
app.on("browser-window-created", (_e, w) => w.webContents.once("did-finish-load", async () => {
  const wc = w.webContents;
  const key = (key, mods = {}) => wc.emit("before-input-event", { preventDefault() {} }, { type: "keyDown", key, ...mods });
  const js = (c) => wc.executeJavaScript(c, true);
  await js('location.href = "/second"'); await sleep(1000);
  console.log("CTL-CHECK after navigation: " + wc.getURL());
  key("ArrowLeft", { alt: true }); await sleep(1000);
  console.log("CTL-CHECK after Alt+Left: " + wc.getURL());
  key("ArrowRight", { alt: true }); await sleep(1000);
  console.log("CTL-CHECK after Alt+Right: " + wc.getURL());
  key("=", { control: true });
  console.log("CTL-CHECK zoom level after Ctrl+Plus: " + wc.getZoomLevel());
  app.exit(0);
}));
setTimeout(() => { console.log("CTL-CHECK timeout"); app.exit(1); }, 25000);
require("../dist/src/main/index.js");
