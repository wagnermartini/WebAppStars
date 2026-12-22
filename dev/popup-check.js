// Real check: a page opens a login popup on another site; the popup must open inside the app and talk back to its opener.
const { app } = require("electron");
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
app.setAppPath(path.join(__dirname, ".."));
process.argv.push("--app", "popup");
const cfg = path.join(process.env.XDG_CONFIG_HOME, "WebAppStars");
fs.mkdirSync(cfg, { recursive: true });
fs.writeFileSync(path.join(cfg, "apps.json"), JSON.stringify([{ id: "popup", name: "Popup", url: "http://127.0.0.1:8097/" }]));
const page = (b) => (q, r) => { r.setHeader("content-type", "text/html"); r.end(b); };
http.createServer(page(`<title>waiting</title><script>
  addEventListener("message", (e) => { document.title = "got:" + e.data; });
  setTimeout(() => window.open("http://localhost:8096/login", "login", "width=500,height=600"), 500);
</script>`)).listen(8097, "127.0.0.1");
http.createServer(page(`<title>idp</title><script>window.opener.postMessage("token123", "*"); setTimeout(() => window.close(), 300);</script>`)).listen(8096, "127.0.0.1");
app.on("browser-window-created", (_e, w) => w.webContents.on("page-title-updated", (_ev, t) => { if (t.startsWith("got:")) { console.log("POPUP-CHECK " + t); setTimeout(() => { console.log("POPUP-CHECK clean exit, no main process error"); app.exit(t === "got:token123" ? 0 : 1); }, 2000); } }));
setTimeout(() => { console.log("POPUP-CHECK timeout"); app.exit(1); }, 20000);
process.on("uncaughtException", (e) => { console.log("UNCAUGHT " + e.message); app.exit(2); });
require("../dist/src/main/index.js");
