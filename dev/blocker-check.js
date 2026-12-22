// Real Electron check: a page loads a script from a "tracker" host; with the blocker on, it must not load.
const { app, BrowserWindow, session } = require("electron");
const http = require("node:http");
const path = require("node:path");
const { Blocker } = require(path.join(__dirname, "..", "dist", "src", "main", "blocker.js"));
app.commandLine.appendSwitch("host-resolver-rules", "MAP tracker.test 127.0.0.1, MAP site.test 127.0.0.1");
const srv = http.createServer((q, r) => {
  if (q.url.startsWith("/t.js")) { r.setHeader("content-type", "text/javascript"); return r.end("document.title='tracker-loaded'"); }
  r.setHeader("content-type", "text/html");
  r.end("<title>page</title><script src='http://tracker.test:8765/t.js'></script>");
}).listen(8765, "127.0.0.1");
app.whenReady().then(async () => {
  const b = new Blocker(); b.addList("||tracker.test^");
  let ok = true;
  for (const block of [false, true]) {
    const ses = session.fromPartition("p" + block);
    if (block) ses.webRequest.onBeforeRequest((d, cb) => cb({ cancel: d.resourceType !== "mainFrame" && b.shouldBlock(d.url, "http://site.test:8765/") }));
    const w = new BrowserWindow({ show: false, webPreferences: { partition: "p" + block } });
    await w.loadURL("http://site.test:8765/");
    await new Promise((r) => setTimeout(r, 400));
    const loaded = w.getTitle() === "tracker-loaded";
    console.log(`blocker=${block} trackerLoaded=${loaded}`);
    if (loaded === block) ok = false;
  }
  console.log(ok ? "BLOCKER CHECK PASSED" : "BLOCKER CHECK FAILED");
  srv.close(); app.exit(ok ? 0 : 1);
});
