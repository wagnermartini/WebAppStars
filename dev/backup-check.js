// Real check: create web apps, export a backup, wipe everything, restore (merge and replace) and verify the result.
const { app, nativeImage } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
app.setAppPath(path.join(__dirname, ".."));
const d = (m) => require(path.join(__dirname, "..", "dist", "src", "main", m));
const ok = [];
const check = (name, cond) => { ok.push(cond); console.log("BACKUP-CHECK " + (cond ? "ok   " : "FAIL ") + name); };
app.whenReady().then(() => {
  const px = Buffer.alloc(64 * 64 * 4, 200);
  const icon = "data:image/png;base64," + nativeImage.createFromBitmap(px, { width: 64, height: 64 }).toPNG().toString("base64");
  const exec = ["/usr/bin/webappstars"];
  const { installApp, removeApp } = d("appops.js"), registry = d("registry.js"), bl = d("blocklists.js"), certs = d("certs.js"), bio = d("backupio.js"), desk = d("desktop.js"), icons = d("icons.js");

  installApp({ id: "chat", name: "Chat", url: "https://chat.example.org/", shortcut: false, blockAds: true, permissions: { camera: true }, extraSites: ["login.example.org"] }, icon, exec);
  installApp({ id: "mail", name: "Mail", url: "https://mail.example.org/" }, icon, exec);
  bl.setEnabled("lowe", true);
  bl.add("My list", "https://example.org/list.txt");
  certs.setChoice("chat", "chat.example.org", "sha256/AbCdEfGh1234");

  const file = path.join(process.env.XDG_DATA_HOME, "backup.json");
  bio.writeBackup(file, bio.collect("1.0.0", { lang: "pt-PT", theme: "dark" }));
  const text = fs.readFileSync(file, "utf8");
  check("backup holds no cookies or sessions", !/cookie|profiles/i.test(text));
  check("backup file is private (0600)", (fs.statSync(file).mode & 0o777) === 0o600);

  // wipe like a fresh machine
  for (const a of registry.list()) removeApp(a.id);
  fs.rmSync(path.join(process.env.XDG_CONFIG_HOME, "WebAppStars", "blocklists.json"), { force: true });
  fs.rmSync(path.join(process.env.XDG_CONFIG_HOME, "WebAppStars", "cert-choices.json"), { force: true });
  check("wiped", registry.list().length === 0 && !bl.list().some((l) => l.enabled));

  const r = bio.restore(bio.readBackup(file), "merge", exec);
  const chat = registry.get("chat");
  check("two web apps restored", r.apps === 2 && registry.list().length === 2);
  check("options restored", chat.blockAds === true && chat.permissions.camera === true && chat.extraSites[0] === "login.example.org");
  check("icon restored", !!chat.icon && fs.existsSync(chat.icon) && fs.existsSync(icons.iconDir() + "/256x256/apps/webappstars-chat.png"));
  check("menu entry restored", fs.existsSync(desk.desktopFilePath(chat)) && /Exec="\/usr\/bin\/webappstars" --app chat/.test(fs.readFileSync(desk.desktopFilePath(chat), "utf8")));
  check("block lists restored", bl.list().find((l) => l.id === "lowe").enabled && bl.list().some((l) => l.name === "My list" && l.enabled));
  check("certificate choice restored", certs.getChoice("chat", "chat.example.org") === "sha256/AbCdEfGh1234");

  installApp({ id: "extra", name: "Extra", url: "https://extra.example.org/" }, icon, exec);
  bio.restore(bio.readBackup(file), "replace", exec);
  check("replace removes web apps that are not in the backup", !registry.get("extra") && registry.list().length === 2 && !fs.existsSync(desk.desktopFilePath({ id: "extra" })));
  app.exit(ok.every(Boolean) ? 0 : 1);
});
setTimeout(() => { console.log("BACKUP-CHECK timeout"); app.exit(1); }, 30000);
