// Real check: extra sites stay in the window, unrelated sites do not, and the user agent has no Electron token.
const { app } = require("electron");
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
app.setAppPath(path.join(__dirname, ".."));
process.argv.push("--app", "nav");
const cfg = path.join(process.env.XDG_CONFIG_HOME, "WebAppStars");
fs.mkdirSync(cfg, { recursive: true });
fs.writeFileSync(path.join(cfg, "apps.json"), JSON.stringify([{ id: "nav", name: "Nav", url: "http://127.0.0.1:8093/", extraSites: ["localhost"] }]));
const site = (title) => (q, r) => { r.setHeader("content-type", "text/html"); r.end(`<title>${title}</title>${title}`); };
http.createServer(site("home")).listen(8093, "127.0.0.1");
http.createServer(site("extra")).listen(8092, "127.0.0.1");
http.createServer(site("other")).listen(8091, "127.0.0.2");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
app.on("browser-window-created", (_e, w) => w.webContents.once("did-finish-load", async () => {
  const js = (c) => w.webContents.executeJavaScript(c, true);
  console.log("NAV-CHECK userAgent has Electron: " + /Electron/i.test(await js("navigator.userAgent")));
  await js('location.href = "http://127.0.0.2:8091/"'); await sleep(1500);
  console.log("NAV-CHECK unrelated site, title now: " + w.webContents.getTitle());
  await js('location.href = "http://localhost:8092/"'); await sleep(1500);
  console.log("NAV-CHECK listed site, title now: " + w.webContents.getTitle());
  app.exit(0);
}));
setTimeout(() => { console.log("NAV-CHECK timeout"); app.exit(1); }, 25000);
require("../dist/src/main/index.js");
