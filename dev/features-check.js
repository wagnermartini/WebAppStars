// Real checks for downloads, screen sharing and spell checking. CHECK=downloads|screen|screen-denied|spell
const { app } = require("electron");
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
app.setAppPath(path.join(__dirname, ".."));
process.argv.push("--app", "feat");
const check = process.env.CHECK;
const cfg = path.join(process.env.XDG_CONFIG_HOME, "WebAppStars");
fs.mkdirSync(cfg, { recursive: true });
const dlDir = "/tmp/dl-test-" + Date.now(); // a fresh folder per run, nothing to delete
fs.writeFileSync(path.join(cfg, "apps.json"), JSON.stringify([{ id: "feat", name: "Feat", url: "http://127.0.0.1:8089/", permissions: { screen: check === "screen" } }]));
fs.writeFileSync(path.join(cfg, "settings.json"), JSON.stringify({ downloads: { mode: "auto", folder: dlDir, notify: false }, spellcheck: { languages: ["en-US"] } }));
http.createServer((q, r) => {
  if (q.url.startsWith("/file")) { r.setHeader("content-type", "application/octet-stream"); r.setHeader("content-disposition", 'attachment; filename="report.txt"'); return r.end("hello"); }
  r.setHeader("content-type", "text/html");
  r.end('<title>feat</title><div id="t" contenteditable="true" spellcheck="true" style="width:320px;height:60px;border:1px solid #888;margin:20px;font:16px sans-serif"></div>');
}).listen(8089, "127.0.0.1");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const say = (m) => console.log("FEATURES-CHECK " + m);
app.on("browser-window-created", (_e, w) => w.webContents.once("did-finish-load", async () => {
  const wc = w.webContents;
  const js = (c) => wc.executeJavaScript(c, true);
  if (check === "downloads") {
    await js('location.href = "/file1"'); await sleep(2000);
    await js('location.href = "/file2"'); await sleep(2000);
    say("files in the download folder: " + JSON.stringify(fs.existsSync(dlDir) ? fs.readdirSync(dlDir).sort() : []));
  } else if (check === "screen" || check === "screen-denied") {
    const r = await js('navigator.mediaDevices.getDisplayMedia({video:true}).then(s=>"stream with "+s.getVideoTracks().length+" video track", e=>e.name)');
    say(check + " => " + r);
  } else if (check === "spell") {
    await js('document.getElementById("t").focus()');
    for (const ch of "helllo wrld ") wc.insertText(ch);
    for (const ev of ["spellcheck-dictionary-initialized", "spellcheck-dictionary-download-begin", "spellcheck-dictionary-download-success", "spellcheck-dictionary-download-failure"]) wc.session.on(ev, (_e, lang) => say("event " + ev + " " + lang));
    wc.session.setSpellCheckerLanguages(["en-US"]); // trigger the dictionary load events
    let got = null;
    wc.on("context-menu", (_ev, p) => { got = { word: p.misspelledWord, suggestions: p.dictionarySuggestions.slice(0, 3) }; });
    await sleep(15000); // time for the dictionary download on first use
    await js('document.getElementById("t").blur(); document.getElementById("t").focus()'); // re-check the text now that the dictionary is ready
    for (const ch of "xyzzq ") wc.insertText(ch);
    await sleep(2000);
    const pos = await js('(function(){var b=document.getElementById("t").getBoundingClientRect();return {x:Math.round(b.left+25),y:Math.round(b.top+12)}})()');
    wc.sendInputEvent({ type: "mouseMove", x: pos.x, y: pos.y });
    wc.sendInputEvent({ type: "mouseDown", x: pos.x, y: pos.y, button: "right", clickCount: 1 });
    wc.sendInputEvent({ type: "mouseUp", x: pos.x, y: pos.y, button: "right", clickCount: 1 });
    await sleep(2500);
    say("languages=" + JSON.stringify(wc.session.getSpellCheckerLanguages()) + " enabled=" + wc.session.isSpellCheckerEnabled() + " context-menu=" + JSON.stringify(got));
  }
  app.exit(0);
}));
setTimeout(() => { say("timeout"); app.exit(1); }, 55000);
require("../dist/src/main/index.js");
