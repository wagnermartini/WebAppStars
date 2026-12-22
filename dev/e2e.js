// Drives the real manager UI under Xvfb: detect icon from a local site, save, check .desktop and icons.
const { app, BrowserWindow, nativeImage } = require("electron");
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..");
app.setAppPath(root);

const px = Buffer.alloc(128 * 128 * 4, 0);
for (let i = 0; i < px.length; i += 4) { px[i] = 0x3a; px[i + 1] = 0x6d; px[i + 2] = 0xf0; px[i + 3] = 255; }
const png = nativeImage.createFromBitmap(px, { width: 128, height: 128 }).toPNG();
http.createServer((q, r) => {
  if (q.url === "/icon.png") { r.setHeader("content-type", "image/png"); return r.end(png); }
  r.setHeader("content-type", "text/html");
  r.end('<title>Site</title><link rel="apple-touch-icon" sizes="128x128" href="/icon.png"><h1>Site</h1>');
}).listen(8099, "127.0.0.1");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
app.on("browser-window-created", (_e, win) => {
  if (win.getTitle() !== "WebAppStars" && win.webContents.getURL() !== "") { /* web app window */ }
  win.webContents.on("did-finish-load", async () => {
    if (!win.webContents.getURL().includes("renderer/index.html")) return;
    const js = (c) => win.webContents.executeJavaScript(c);
    await sleep(500);
    await js(`document.getElementById("add").click()`);
    await js(`document.getElementById("name").value="Demo Site"; document.getElementById("url").value="http://127.0.0.1:8099/"; document.getElementById("detect").click()`);
    await sleep(2500);
    const shot = async (n) => fs.writeFileSync(`/app/out/${n}.png`, (await win.webContents.capturePage()).toPNG());
    await shot("form");
    await js(`document.getElementById("shortcut").checked=true; document.getElementById("form").requestSubmit()`);
    await sleep(1500);
    await js(`document.getElementById("theme").value="dark"; document.getElementById("theme").dispatchEvent(new Event("change"))`);
    await sleep(500);
    await shot("list-dark");
    await js(`document.getElementById("settings").click()`);
    await sleep(500);
    await shot("settings");
    await js(`document.getElementById("dlFolder").scrollIntoView()`); await sleep(300); await shot("settings-downloads");
    await js(`window.scrollTo(0, 99999)`); await sleep(300); await shot("settings-bottom");
    await js(`document.getElementById("lang").value="de"; document.getElementById("lang").dispatchEvent(new Event("change"))`); await sleep(600);
    await js(`window.scrollTo(0, 0)`); await sleep(200); await shot("settings-de");
    await js(`document.getElementById("settingsBack").click(); document.getElementById("add").click()`); await sleep(500); await shot("form-de");
    await js(`document.getElementById("cancel").click(); document.getElementById("settings").click()`); await sleep(400);
    const formHasCert = await js(`!!document.getElementById("formView").querySelector(".certs")`);
    console.log("E2E form has no certificate section: " + !formHasCert);
    const h = process.env.HOME, d = process.env.XDG_DATA_HOME;
    const checks = {
      desktop: fs.existsSync(`${d}/applications/webappstars-demo-site.desktop`),
      shortcut: fs.existsSync(`${h}/Desktop/webappstars-demo-site.desktop`),
      icon256: fs.existsSync(`${d}/icons/hicolor/256x256/apps/webappstars-demo-site.png`),
      icon48: fs.existsSync(`${d}/icons/hicolor/48x48/apps/webappstars-demo-site.png`)
    };
    console.log("E2E " + JSON.stringify(checks));
    console.log(fs.readFileSync(`${d}/applications/webappstars-demo-site.desktop`, "utf8"));
    app.exit(Object.values(checks).every(Boolean) ? 0 : 1);
  });
});
require("../dist/src/main/index.js");
