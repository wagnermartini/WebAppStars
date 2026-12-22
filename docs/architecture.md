# WebAppStars architecture

WebAppStars turns any website into a dedicated desktop application on Linux (GNOME on Wayland first).
It embeds Chromium through Electron, so no installed browser is needed.

## Goals

- One window per web app, no browser chrome (no tabs, no address bar, no menus).
- Own taskbar identity per web app: icon, name and Wayland `app_id` that match a generated `.desktop` file.
- Persistent session per web app (cookies, local storage, client certificates, for example for Rocket.Chat).
- Desktop notifications, ad and tracker blocking, unread badge when the desktop supports it.
- No password manager (sessions and certificates only).

## Components

```
src/main/        Electron main process
  index.ts         entry point, command line (--app <id>), single instance per app
  registry.ts      reads and writes the web app definitions (JSON)
  window.ts        creates the dedicated window and applies the app identity
  session.ts       persistent partition per web app, permissions, client certificates
  desktop.ts       generates and removes .desktop files and icons
  blocker.ts       request filtering from filter lists
  audit.ts         append only JSONL audit log
  i18n.ts          loads i18n/*.json
src/renderer/    Manager UI (list, add, edit, remove web apps), themes through CSS variables
src/preload/     minimal, typed bridge between the manager UI and the main process
i18n/            en.json, pt-PT.json
tests/           plain Node test runner (no test framework)
```

## Data flow

1. The manager UI (`webappstars` without arguments) lists the web apps stored in `~/.config/WebAppStars/apps.json`.
2. Creating a web app stores `{ id, name, url, icon }`, downloads the favicon, and writes
   `~/.local/share/applications/webappstars-<id>.desktop` with `StartupWMClass=webappstars-<id>`
   and `Exec=<binary> --app <id>`.
3. Launching the entry runs the same binary with `--app <id>`. The main process opens a window
   bound to the persistent partition `persist:webapp-<id>` and sets the Wayland `app_id`
   (`app.setDesktopName`) so GNOME groups the window under the right icon.
4. Navigation outside the web app origin opens in the default system browser.

## Security

- `contextIsolation` on, `nodeIntegration` off, `sandbox` on for web app windows; the remote site never gets a preload.
- The manager UI is local only, with a strict Content Security Policy (no inline scripts).
- Permission requests (notifications, camera, microphone, geolocation) are denied by default and allowed per web app.
- Client certificates: handled by the `select-client-certificate` event, chosen once and remembered per web app.
  This must be verified against a real Rocket.Chat server before it is promised.
- No secrets in the repository. Nothing is sent outside the machine, no telemetry.

## Audit log

There is no database. Every action (create, edit, remove, launch, permission decision, certificate choice, blocked
navigation, error) is appended to `~/.local/state/WebAppStars/audit.jsonl` with `time`, `action`, `appId`,
`outcome` (`Allowed`, `Denied` or `Error`) and a reason. One writer (`audit.ts`), flushed on shutdown.
Secrets and URLs with credentials are never written.

## Internationalisation and themes

Texts live in `i18n/en.json` and `i18n/pt-PT.json`; a test fails when a key is missing in any language.
Colours exist only as CSS variables, with light, dark and custom themes.

## Packaging

- `electron-builder` produces an AppImage for testing and a `.deb` afterwards. Flatpak is a later option.
- Builds run in a container; the Wayland check on GNOME is done manually on the desktop.

## Known limits

- GNOME shows no tray icons by default, so the tray is optional.
- Unread badges depend on the dock (Unity launcher API support).
- Widevine DRM is not included.

## Sessions and client certificates
- Each web app uses the persistent partition `persist:webapp-<id>` and its own userData folder.
- Session cookies get a 30 day expiry and are flushed to disk, so logins survive restarts.
- Client certificates come from the system NSS store (`~/.pki/nssdb`). One candidate is used automatically; with several, a dialog asks once and the SHA-256 fingerprint is remembered per web app and host in `cert-choices.json` (mode 0600, no key material).
- Audit actions: `certificate.request`, `certificate.select`, `certificate.remember`, `certificate.forget`, `webapp.load`.
- Real check: `dev/mtls-setup.sh` then `dev/mtls.sh` (HTTPS server requiring a client certificate, Electron under Xvfb in a container).

## Ad and tracker blocking

Optional per web app (`blockAds` in `apps.json`, off by default, checkbox in the manager). `blocker.ts` parses filter
lists (`||domain^`, `@@||domain^` exceptions, hosts lines; other syntax is ignored) from the bundled `lists/default.txt`
plus any `*.txt` in `~/.config/WebAppStars/filters/`. The web app session cancels matching sub requests in
`webRequest.onBeforeRequest`; the main frame and the web app's own host are never blocked. Blocking is audited
in aggregate (`request.block`, `Denied`) without full URLs. Real check: `dev/blocker-check.js` under Xvfb.

## Navigation, sign in and permissions

- Window opening and navigation rules live in `navpolicy.ts`. Popups (`window.open` with window features) open inside the app with the same session, so login flows can talk back to their opener. Plain links to other sites open in the system browser.
- The main window stays on the web app's own site, on a short list of exact sign in hosts (Google, Microsoft, Apple) and on the sites the user lists per web app (`extraSites`). The window has no address bar, so the list is deliberately short.
- The user agent has the `Electron` and app name tokens removed (`useragent.ts`), because Google refuses to sign in from embedded Electron browsers. Real Google sign in could not be tested in the container.
- Permissions are per web app (`permissions.ts`): notifications and fullscreen on by default; camera, microphone, location and clipboard read off; everything else is always denied. Real checks: `dev/permission-check.js`, `dev/fullscreen-check.js`, `dev/navigation-check.js`.

## Global ad and tracker lists

Settings has a list of block lists (`blocklists.ts`): presets (Peter Lowe's, AdGuard DNS, StevenBlack hosts, EasyList, EasyPrivacy, all off by default) plus the user's own https lists. Enabled lists are downloaded to `~/.local/share/WebAppStars/filters/`, refreshed in the background when older than a week, and loaded by every web app that has blocking on. Only server rules (`||domain^`, hosts lines) are used; cosmetic filters and URL path rules are ignored, so empty ad spaces stay and video ads served with the video (YouTube) are not stopped. Downloaded text is only ever parsed, never executed. Real check: `dev/lists-check.sh`.

## Spell checking, downloads and screen sharing

- Global settings live in `~/.config/WebAppStars/settings.json` (`settings.ts`): download behaviour and spell check languages. Every web app is its own process and reads them when it starts, so changes apply the next time a web app opens.
- Spell checking uses the Chromium dictionaries (downloaded on first use of a language). It can be switched off per web app. The right click menu shows suggestions and "Add to dictionary".
- Downloads (`downloads.ts`, hooked in `index.ts`): "ask" mode opens the save dialog in the last folder used; "auto" mode saves into the chosen folder under a safe, unique name (`report (1).pdf`), never outside that folder. Progress shows on the dock icon and a notification can offer to open the folder.
- Screen sharing (`screenshare.ts`) is the `screen` permission. On Wayland the system portal shows the picker; on X11 a small dialog lists screens and windows. Real check: `dev/features-check.js` (X11 only; the Wayland portal path can only be tested on a real desktop).
