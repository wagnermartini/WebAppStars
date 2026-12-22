// Real check: `set` resizes and moves the web app window then closes it; `get` reopens and prints the bounds.
const { app, BrowserWindow } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const mode = process.env.WIN_MODE;
app.setAppPath(path.join(__dirname, ".."));
process.argv.push("--app", "win");
const cfg = path.join(process.env.XDG_CONFIG_HOME, "WebAppStars");
fs.mkdirSync(cfg, { recursive: true });
fs.writeFileSync(path.join(cfg, "apps.json"), JSON.stringify([{ id: "win", name: "Win", url: "data:text/html,<title>w</title>hello".replace("data:", "http://127.0.0.1:1/") }]));
app.on("browser-window-created", (_e, w) => {
  setTimeout(() => {
    if (mode === "set") { w.setBounds({ x: 120, y: 90, width: 700, height: 500 }); setTimeout(() => w.close(), 1200); }
    else { console.log("BOUNDS " + JSON.stringify(w.getBounds())); app.exit(0); }
  }, 1500);
});
require("../dist/src/main/index.js");
