import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import * as registry from "../src/main/registry.js";
import * as desktop from "../src/main/desktop.js";
import * as certs from "../src/main/certs.js";
import { unreadFromTitle } from "../src/main/unread.js";
import { Blocker } from "../src/main/blocker.js";
import * as certstore from "../src/main/certstore.js";
import * as nav from "../src/main/navpolicy.js";
import * as ws from "../src/main/windowstate.js";
import * as launcher from "../src/main/launcher.js";
import { createBadge } from "../src/main/badge.js";
import * as perm from "../src/main/permissions.js";
import { cleanUserAgent } from "../src/main/useragent.js";
import { shortcut, clampZoom } from "../src/main/controls.js";
import * as bl from "../src/main/blocklists.js";
import * as backup from "../src/main/backup.js";
import * as setts from "../src/main/settings.js";
import * as dl from "../src/main/downloads.js";
import * as lang from "../src/main/lang.js";
import * as denv from "../src/main/desktopenv.js";
import * as det from "../src/main/icons-detect.js";

// Isolate all XDG directories (paths are read lazily, so this is safe after the imports).
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "wasp-"));
process.env.XDG_CONFIG_HOME = path.join(tmp, "c");
process.env.XDG_DATA_HOME = path.join(tmp, "d");
process.env.XDG_STATE_HOME = path.join(tmp, "s");
process.env.HOME = tmp;


const tests: Array<[string, () => void | Promise<void>]> = [
  ["registry saves and lists", () => {
    registry.save({ id: "chat", name: "Chat", url: "https://chat.example.com" });
    assert.equal(registry.list().length, 1);
    assert.equal(registry.get("chat")?.name, "Chat");
  }],
  ["registry rejects bad input", () => {
    assert.throws(() => registry.save({ id: "Bad Id", name: "x", url: "https://a.b" }));
    assert.throws(() => registry.save({ id: "ok", name: "x", url: "file:///etc/passwd" }));
    assert.throws(() => registry.save({ id: "ok", name: "x", url: "https://u:p@a.b" }));
  }],
  ["desktop entry matches app_id", () => {
    const app = { id: "chat", name: "Chat", url: "https://chat.example.com" };
    const t = desktop.desktopEntry(app, ["/opt/WebAppStars.AppImage"]);
    assert.match(t, /StartupWMClass=webappstars-chat/);
    assert.match(t, /Exec="\/opt\/WebAppStars.AppImage" --app chat/);
    desktop.install(app, ["/opt/x"]);
    assert.ok(fs.existsSync(desktop.desktopFilePath(app)));
    desktop.uninstall(app);
    assert.ok(!fs.existsSync(desktop.desktopFilePath(app)));
  }],
  ["icon detection parses html and manifest", () => {
    const html = `<link rel="icon" href="/f.png" sizes="32x32"><link rel="apple-touch-icon" href="a.png">
      <link rel="mask-icon" href="m.svg"><link rel="manifest" href="/m.json">`;
    const p = det.parseHtml(html, "https://x.test/app/");
    assert.equal(p.manifest, "https://x.test/m.json");
    assert.equal(p.candidates.length, 2);
    const mf = det.parseManifest('{"icons":[{"src":"i512.png","sizes":"512x512"}]}', "https://x.test/m.json");
    assert.equal(mf[0].size, 512);
    const ranked = det.rank([...p.candidates, ...mf, det.defaultFavicon("https://x.test")]);
    assert.equal(ranked[0].url, "https://x.test/i512.png");
    assert.equal(ranked[ranked.length - 1].kind, "favicon");
  }],
  ["icon detection refuses private hosts", () => {
    assert.ok(!det.isAllowedHost("http://192.0.2.1/i.png", "https://x.test"));
    assert.ok(!det.isAllowedHost("http://localhost/i.png", "https://x.test"));
    assert.ok(det.isAllowedHost("https://cdn.other.test/i.png", "https://x.test"));
    assert.ok(det.isAllowedHost("http://192.0.2.50/i.png", "http://192.0.2.50:8080"));
  }],
  ["certificate choice is remembered per app and host", () => {
    const a = { fingerprint: "sha256/A", subjectName: "A" };
    const b = { fingerprint: "sha256/B", subjectName: "B" };
    assert.equal(certs.pick("chat", "h.test", [a]), a);
    assert.equal(certs.pick("chat", "h.test", [a, b]), undefined);
    certs.setChoice("chat", "h.test", "sha256/B");
    assert.equal(certs.pick("chat", "h.test", [a, b]), b);
    assert.equal(certs.pick("other", "h.test", [a, b]), undefined);
    certs.forget("chat");
    assert.equal(certs.pick("chat", "h.test", [a, b]), undefined);
  }],
  ["unread counter from title", () => {
    assert.equal(unreadFromTitle("(3) Inbox"), 3);
    assert.equal(unreadFromTitle("[12] Chat"), 12);
    assert.equal(unreadFromTitle("(99+) Mail"), 99);
    assert.equal(unreadFromTitle("Inbox (3)"), 0);
    assert.equal(unreadFromTitle("Plain"), 0);
  }],
  ["blocker applies domain rules and exceptions", () => {
    const b = new Blocker();
    b.addList("! c\n||ads.example.net^\n0.0.0.0 track.test\n@@||ok.ads.example.net^\n##.banner\n||x.com/path^");
    assert.equal(b.rules, 3);
    const app = "https://chat.example.com";
    assert.ok(b.shouldBlock("https://ads.example.net/a.js", app));
    assert.ok(b.shouldBlock("https://sub.ads.example.net/a.js", app));
    assert.ok(b.shouldBlock("http://track.test/p", app));
    assert.ok(!b.shouldBlock("https://ok.ads.example.net/a.js", app));
    assert.ok(!b.shouldBlock("https://other.org/a.js", app));
    assert.ok(!b.shouldBlock("https://ads.example.net/a.js", "https://ads.example.net"));
    assert.ok(!b.shouldBlock("data:text/plain,hi", app));
  }],
  ["registry keeps blockAds", () => {
    registry.save({ id: "ads", name: "A", url: "https://a.example.com", blockAds: true });
    assert.equal(registry.get("ads")?.blockAds, true);
  }],
  ["icon detection falls back to site root and parent domain", () => {
    assert.deepEqual(det.fallbackPages("https://auth.example.org/realms/x?y=1"),
      ["https://auth.example.org/realms/x?y=1", "https://auth.example.org/", "https://example.org/", "https://www.example.org/"]);
    assert.deepEqual(det.fallbackPages("http://192.0.2.50:8080/a"), ["http://192.0.2.50:8080/a", "http://192.0.2.50:8080/"]);
  }],
  ["system certificate tools are preferred over the bundled ones", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wasp-tools-"));
    fs.writeFileSync(path.join(dir, "certutil"), "#!/bin/sh\n", { mode: 0o755 });
    const oldPath = process.env.PATH;
    try {
      process.env.PATH = dir;
      assert.equal(certstore.toolPath("certutil"), path.join(dir, "certutil"));
      process.env.PATH = "/nonexistent";
      assert.equal(certstore.toolPath("certutil"), undefined); // no system tool and no bundle in a test run
    } finally {
      process.env.PATH = oldPath;
    }
  }],
  ["certutil output is parsed into user certificates", () => {
    const out = "Certificate Nickname                                         Trust Attributes\n\nMy Company Cert                                              u,u,u\nSome CA                                                      CT,C,C\n";
    assert.deepEqual(certstore.parseList(out), ["My Company Cert"]);
  }],
  ["navigation policy keeps logins in the app", () => {
    const app = "https://chat.example.org/home";
    assert.ok(nav.sameSite("https://auth.example.org/x", app));
    assert.ok(!nav.sameSite("https://evil.test/", app));
    assert.ok(!nav.sameSite("http://192.0.2.1/", "http://192.0.2.2/"));
    assert.equal(nav.decideOpen("https://auth.other.test/login", app, "width=500,height=600", "new-window"), "popup");
    assert.equal(nav.decideOpen("https://news.test/", app, "", "foreground-tab"), "external");
    assert.equal(nav.decideOpen("https://chat.example.org/x", app, "", "foreground-tab"), "window");
    assert.equal(nav.decideOpen("file:///etc/passwd", app, "", "foreground-tab"), "deny");
  }],
  ["window state is restored and made safe", () => {
    const screens = [{ x: 0, y: 0, width: 1920, height: 1080 }];
    const fb = { width: 1200, height: 800 };
    assert.deepEqual(ws.fit(undefined, fb, screens), { width: 1200, height: 800, maximized: false });
    const kept = ws.fit({ width: 900, height: 700, x: 100, y: 50, maximized: true }, fb, screens);
    assert.deepEqual(kept, { width: 900, height: 700, x: 100, y: 50, maximized: true });
    const gone = ws.fit({ width: 900, height: 700, x: 3000, y: 50 }, fb, screens); // monitor unplugged
    assert.equal(gone.x, undefined);
    assert.equal(ws.fit({ width: 50, height: 99999 }, fb, screens).width, 300);
    assert.equal(ws.fit({ width: 50, height: 99999 }, fb, screens).height, 1080);
  }],
  ["launcher count signal is well formed", () => {
    const a = launcher.launcherArgs("chat", 3);
    assert.equal(a[a.indexOf("--signal") + 2], "application://webappstars-chat.desktop");
    assert.equal(a[a.length - 1], "{'count': <int64 3>, 'count-visible': <true>}");
    assert.match(launcher.launcherArgs("chat", 0).at(-1)!, /<false>/);
  }],
  ["unread counter is read from known title shapes", () => {
    assert.equal(unreadFromTitle("(3) Inbox"), 3);
    assert.equal(unreadFromTitle("[12] Chat"), 12);
    assert.equal(unreadFromTitle("1 unread message - Room X - Example Chat"), 1);
    assert.equal(unreadFromTitle("5 unread messages - Room X - Site"), 5);
    assert.equal(unreadFromTitle("2 mensagens não lidas - Sala - Site"), 2);
    assert.equal(unreadFromTitle("1 mensagem nao lida - Sala - Site"), 1);
    assert.equal(unreadFromTitle("general - 1 unread message - Example Chat"), 1);
    assert.equal(unreadFromTitle("general - 3 mensagens não lidas - Site"), 3);
    assert.equal(unreadFromTitle("Alice Example - Example Chat"), 0);
    assert.equal(unreadFromTitle("2024 Report - Site"), 0);
  }],
  ["backup file is validated and round trips", () => {
    const png = "data:image/png;base64,iVBORw0KGgo=";
    const b = backup.build({ appVersion: "1.0.0",
      apps: [{ id: "chat", name: "Chat", url: "https://chat.example.org/", shortcut: true, blockAds: true, permissions: perm.resolve({ camera: true }), extraSites: ["login.example.org"], iconDataUrl: png }],
      lists: [{ id: "lowe", name: "Lowe", url: "https://example.org/l.txt", enabled: true, builtin: true }], settings: setts.sanitize({ downloads: { mode: "auto", folder: "/tmp/dl" }, spellcheck: { languages: ["pt-PT"] } }),
      certChoices: { chat: { "chat.example.org": "sha256/AbCdEfGh1234" } }, prefs: { lang: "pt-PT", theme: "dark" } });
    const back = backup.parse(JSON.stringify(b));
    assert.equal(back.apps[0].iconDataUrl, png);
    assert.equal(back.apps[0].permissions?.camera, true);
    assert.deepEqual(back.apps[0].extraSites, ["login.example.org"]);
    assert.equal(back.certChoices.chat["chat.example.org"], "sha256/AbCdEfGh1234");
    assert.deepEqual(back.prefs, { lang: "pt-PT", theme: "dark" });
    assert.equal(back.settings.downloads.mode, "auto");
    assert.deepEqual(back.settings.spellcheck.languages, ["pt-PT"]);
    assert.throws(() => backup.parse("not json"));
    assert.throws(() => backup.parse(JSON.stringify({ format: "other", version: 1 })));
    assert.throws(() => backup.parse(JSON.stringify({ ...b, version: 2 })));
    assert.throws(() => backup.parse(JSON.stringify({ ...b, apps: [{ ...b.apps[0], id: "../evil" }] })));
    assert.throws(() => backup.parse(JSON.stringify({ ...b, apps: [{ ...b.apps[0], url: "file:///etc/passwd" }] })));
    assert.throws(() => backup.parse(JSON.stringify({ ...b, apps: [{ ...b.apps[0], iconDataUrl: "data:text/html;base64,PHNjcmlwdD4=" }] })));
    assert.throws(() => backup.parse(JSON.stringify({ ...b, apps: [b.apps[0], b.apps[0]] }))); // duplicate id
    const dirty = backup.parse(JSON.stringify({ ...b, prefs: { lang: "x", theme: "dark", evil: "1", accent: "red" }, lists: [{ id: "x", name: "x", url: "http://insecure.test/l", enabled: true }] }));
    assert.deepEqual(dirty.prefs, { theme: "dark" });
    assert.equal(dirty.lists.length, 0);
    assert.match(backup.defaultFileName(new Date(2026, 11, 5)), /^webappstars-backup-20261205\.json$/);
  }],
  ["global settings are sanitised", () => {
    const d = setts.sanitize({});
    assert.deepEqual(d, { downloads: { mode: "ask", folder: "", notify: true }, spellcheck: { languages: [] } });
    const s = setts.sanitize({ downloads: { mode: "evil", folder: "relative/path", notify: false }, spellcheck: { languages: ["pt-PT", "en-US", "../x", 5, "bad lang"] } });
    assert.equal(s.downloads.mode, "ask");
    assert.equal(s.downloads.folder, "");
    assert.equal(s.downloads.notify, false);
    assert.deepEqual(s.spellcheck.languages, ["pt-PT", "en-US"]);
    assert.equal(setts.sanitize({ downloads: { folder: "/home/u/Down/../Files" } }).downloads.folder, "/home/u/Files");
    assert.deepEqual(setts.load(), d); // nothing saved yet
    setts.save({ downloads: { mode: "auto" } });
    assert.equal(setts.load().downloads.mode, "auto");
  }],
  ["downloads: safe names and no overwriting", () => {
    assert.equal(dl.safeName("../../etc/passwd"), "passwd");
    assert.equal(dl.safeName("..\\evil.exe"), "evil.exe");
    assert.equal(dl.safeName(".bashrc"), "bashrc");
    assert.equal(dl.safeName(""), "download");
    assert.equal(dl.safeName("a:b*c?.txt"), "a_b_c_.txt");
    const taken = new Set(["/d/report.pdf", "/d/report (1).pdf"]);
    assert.equal(dl.uniquePath("/d", "report.pdf", (p) => taken.has(p)), "/d/report (2).pdf");
    assert.equal(dl.uniquePath("/d", "new.txt", (p) => taken.has(p)), "/d/new.txt");
    assert.equal(dl.uniquePath("/d", "../x.txt", () => false), "/d/x.txt");
  }],
  ["screen sharing is a separate permission", () => {
    assert.ok(!perm.decide("display-capture", undefined, perm.resolve(undefined)));
    assert.ok(perm.decide("display-capture", undefined, perm.resolve({ screen: true })));
  }],
  ["certutil -K output is parsed into key owners", () => {
    const out = "certutil: Checking token \"NSS Certificate DB\" in slot \"NSS User Private Key and Certificate Services\"\n< 0> rsa      3b2f9a77c1d4e5f60718293a4b5c6d7e8f901234   My Company Cert\n< 1> rsa      aabbccddeeff00112233445566778899aabbccdd   Other, Name (ID 1)\n";
    assert.deepEqual(certstore.parseKeys(out), ["My Company Cert", "Other, Name (ID 1)"]);
  }],
  ["security guardrails: no hidden network, servers, mining or code execution", () => {
    const root = path.join(process.cwd(), "src");
    const files: string[] = [];
    const walk = (d: string): void => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else if (/\.(ts|js|html|css)$/.test(e.name)) files.push(f); } };
    walk(root);
    const rel = (f: string) => path.relative(root, f).replace(/\\/g, "/");
    const text = new Map(files.map((f) => [rel(f), fs.readFileSync(f, "utf8")]));
    const withAny = (re: RegExp) => [...text.entries()].filter(([, t]) => re.test(t)).map(([f]) => f).sort();

    // Network access from the app itself exists in exactly two places: block list download and icon detection.
    assert.deepEqual(withAny(/\bfetch\(|net\.request|https?\.request|WebSocket|net\.connect|dgram|XMLHttpRequest/), ["main/blocklists.ts", "main/icons.ts"]);
    // Running system tools is limited to these files (fixed tools and fixed arguments).
    assert.deepEqual(withAny(/child_process/), ["main/certstore.ts", "main/desktop.ts", "main/icons.ts", "main/launcher.ts", "main/manager.ts"]);
    // No listening servers, no evaluated code, no scripts or styles injected into pages.
    assert.deepEqual(withAny(/createServer\(|\.listen\(|\beval\(|new Function\(|executeJavaScript\(|insertCSS\(|webContents\.debugger/), []);
    // No telemetry, crash reporting, auto update or cryptocurrency mining.
    assert.deepEqual(withAny(/crashReporter|autoUpdater|electron-updater|sentry|google-analytics|segment\.io|mixpanel|stratum\+|xmrig|coinhive|cryptonight|monero|minergate/i), []);
    // The only web addresses written in the code are these (block list presets and the project links).
    const hosts = new Set<string>();
    for (const t of text.values()) for (const m of t.matchAll(/https?:\/\/([a-zA-Z0-9.-]+)/g)) hosts.add(m[1]);
    assert.deepEqual([...hosts].sort(), ["adguardteam.github.io", "easylist.to", "github.com", "pgl.yoyo.org", "raw.githubusercontent.com"]);
  }],
  ["desktop environments are recognised", () => {
    const d = (cur: string | undefined, session?: string) => denv.detect({ XDG_CURRENT_DESKTOP: cur, XDG_SESSION_TYPE: session });
    assert.equal(d("GNOME", "wayland").family, "gnome");
    assert.equal(d("ubuntu:GNOME", "wayland").family, "gnome");
    assert.equal(d("KDE", "wayland").family, "kde");
    assert.equal(d("XFCE", "x11").family, "xfce");
    assert.equal(d("X-Cinnamon", "x11").family, "cinnamon");
    assert.equal(d("COSMIC", "wayland").family, "cosmic");
    assert.equal(d("MATE").family, "mate");
    assert.equal(d("Budgie:GNOME").family, "budgie");
    assert.equal(d("sway").family, "other");
    assert.equal(d(undefined).family, "other");
    assert.equal(d("KDE", "wayland").session, "wayland");
    assert.equal(d("XFCE", "x11").session, "x11");
    assert.equal(d("XFCE").session, "unknown");
  }],
  ["desktop shortcuts are trusted the way each desktop expects", () => {
    const content = "[Desktop Entry]\nName=X\n";
    const sum = crypto.createHash("sha256").update(content).digest("hex");
    assert.deepEqual(denv.shortcutTrust("gnome", "/d/x.desktop", content), [["set", "/d/x.desktop", "metadata::trusted", "true"]]);
    assert.deepEqual(denv.shortcutTrust("cinnamon", "/d/x.desktop", content), [["set", "/d/x.desktop", "metadata::trusted", "true"]]);
    assert.deepEqual(denv.shortcutTrust("xfce", "/d/x.desktop", content), [["set", "/d/x.desktop", "metadata::xfce-exe-checksum", sum], ["set", "/d/x.desktop", "metadata::trusted", "true"]]);
    assert.deepEqual(denv.shortcutTrust("kde", "/d/x.desktop", content), []);
  }],
  ["diagnostics hide the home folder and the user name", () => {
    assert.equal(denv.redact("path /home/ana/.config and ana", "/home/ana", "ana"), "path ~/.config and <user>");
  }],
  ["every language file has exactly the same keys as English", () => {
    const load = (l: string) => JSON.parse(fs.readFileSync(path.join(process.cwd(), "i18n", l + ".json"), "utf8")) as Record<string, string>;
    const en = load("en");
    for (const l of lang.CODES) {
      const t = load(l);
      assert.deepEqual(Object.keys(t).sort(), Object.keys(en).sort(), `keys differ in ${l}`);
      for (const [k, v] of Object.entries(t)) assert.ok(typeof v === "string" && v.trim().length > 0, `${l}: empty text for ${k}`);
    }
    assert.equal(lang.CODES.length, fs.readdirSync(path.join(process.cwd(), "i18n")).filter((f) => f.endsWith(".json")).length); // no file without a menu entry
  }],
  ["system locales map to interface languages", () => {
    assert.equal(lang.fromLocale("pt_BR"), "pt-BR");
    assert.equal(lang.fromLocale("pt-PT"), "pt-PT");
    assert.equal(lang.fromLocale("pt"), "pt-PT");
    assert.equal(lang.fromLocale("de-AT"), "de");
    assert.equal(lang.fromLocale("es_MX"), "es");
    assert.equal(lang.fromLocale("fr"), "fr");
    assert.equal(lang.fromLocale("it-IT"), "it");
    assert.equal(lang.fromLocale("ja-JP"), "en");
    assert.ok(lang.isSupported("pt-BR") && !lang.isSupported("xx"));
  }],
  ["audit log has rows and no secrets", () => {
    const f = path.join(process.env.XDG_STATE_HOME!, "WebAppStars", "audit.jsonl");
    const rows = fs.readFileSync(f, "utf8").trim().split("\n").map((l) => JSON.parse(l));
    assert.ok(rows.some((r) => r.outcome === "Error"));
    assert.ok(rows.some((r) => r.outcome === "Allowed"));
    assert.ok(!fs.readFileSync(f, "utf8").includes("u:p"));
  }]
];

async function main(): Promise<void> {
  let failed = 0;
  for (const [name, fn] of tests) {
    try { await fn(); console.log("ok   " + name); } catch (e) { failed++; console.log("FAIL " + name + ": " + (e as Error).message); }
  }
  if (failed) { console.log(failed + " FAILED"); process.exit(1); }
  console.log("ALL TESTS PASSED");
}
void main();
