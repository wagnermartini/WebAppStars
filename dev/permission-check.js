// Real check of per web app permissions. The container has no camera: NotAllowedError means "denied by us",
// NotFoundError means "permission granted, device missing".
const { app } = require("electron");
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
app.setAppPath(path.join(__dirname, ".."));
process.argv.push("--app", "perm");
const cfg = path.join(process.env.XDG_CONFIG_HOME, "WebAppStars");
fs.mkdirSync(cfg, { recursive: true });
fs.writeFileSync(path.join(cfg, "apps.json"), JSON.stringify([{ id: "perm", name: "Perm", url: "http://127.0.0.1:8094/", permissions: JSON.parse(process.env.PERMS || "{}") }]));
http.createServer((q, r) => { r.setHeader("content-type", "text/html"); r.end("<title>perm</title>x"); }).listen(8094, "127.0.0.1");
app.on("browser-window-created", (_e, w) => w.webContents.on("did-finish-load", async () => {
  const js = (c) => w.webContents.executeJavaScript(c, true);
  const cam = await js('navigator.mediaDevices.getUserMedia({video:true}).then(()=>"ok", e=>e.name)');
  const mic = await js('navigator.mediaDevices.getUserMedia({audio:true}).then(()=>"ok", e=>e.name)');
  const geo = await js('navigator.permissions.query({name:"geolocation"}).then(r=>r.state)');
  console.log("PERM-CHECK camera=" + cam + " microphone=" + mic + " geolocation=" + geo);
  app.exit(0);
}));
setTimeout(() => { console.log("PERM-CHECK timeout"); app.exit(1); }, 20000);
require("../dist/src/main/index.js");
