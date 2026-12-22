# WebAppStars

Turn any website into a dedicated desktop app on Linux. Each web app gets its own window, icon, taskbar entry, saved session and permissions, running on an embedded Chromium (Electron), so no browser has to be installed or chosen.

Designed and tested first on GNOME with Wayland.

## Features

- One window per web app, without browser menus, tabs or address bar.
- Its own taskbar and menu entry with a proper icon, matched to the window (Wayland `app_id`), plus an optional desktop shortcut.
- Icon detection from the website (apple touch icon, manifest, favicon, site root and parent domain), or upload your own (PNG, SVG, ICO, JPG, WebP).
- Separate saved session per web app (cookies and logins survive restarts, never mixed between apps).
- Client certificates: import a `.p12` or `.pfx` from Settings, used automatically when a site asks for one.
- Login pop-ups (OAuth, SSO) open inside the app; Google, Microsoft and Apple sign in pages stay in the window; extra sites can be listed per web app.
- Desktop notifications and an unread counter on the dock icon (Rocket.Chat style titles; needs a dock that reads the Unity launcher entry, such as Ubuntu Dock or Dash to Dock).
- Per web app permissions: notifications and full screen on by default; camera, microphone, location, clipboard reading and screen sharing off. Everything else is always blocked.
- Spell checking with a choice of languages and suggestions in the right click menu (dictionaries are downloaded from Google servers by Chromium on first use).
- Downloads: ask where to save or save automatically in a chosen folder, never overwriting existing files, with a notification when finished.
- Screen sharing as a per web app permission (the system portal picker on Wayland).
- Backup and restore of your web apps, icons, options and settings from Settings.
- Optional ad and tracker blocking with downloadable block lists (Settings), see [docs/ad-blocking.md](docs/ad-blocking.md) for what it can and cannot do.
- Browser keys: Alt+Left and Alt+Right, F5 or Ctrl+R, Ctrl+Plus, Ctrl+Minus, Ctrl+0, F11; right click menu.
- Remembers window size and maximized state. Light, dark and custom themes.
- No password manager, no telemetry. Everything stays on your machine. An audit log of what the app did is kept in `~/.local/state/WebAppStars/audit.jsonl`.

## Install

Download the file for your system from the [releases page](https://github.com/wagnermartini/WebAppStars/releases).

| System | File | Command |
|---|---|---|
| Any Linux | `WebAppStars-<version>.AppImage` | `chmod +x WebAppStars-*.AppImage && ./WebAppStars-*.AppImage` |
| Debian, Ubuntu and derivatives | `webappstars_<version>_amd64.deb` | `sudo apt install ./webappstars_*_amd64.deb` |
| Fedora and RPM based systems | `webappstars-<version>.x86_64.rpm` | `sudo dnf install ./webappstars-*.x86_64.rpm` |

Releases marked "Latest" are stable. Pre-releases named `-dev.N` are test builds from the `dev` branch, meant for testers; they may have bugs. See [docs/releasing.md](docs/releasing.md).

Every release also has a `SHA256SUMS` file and an SBOM (CycloneDX). Check the download with `sha256sum -c`.

The AppImage includes the certificate tools. The `.deb` and `.rpm` depend on `libnss3-tools` and `nss-tools`, which the package manager installs for you.

## Use

1. Start WebAppStars and choose "Add web app".
2. Enter a name and the address. The icon is detected; pick another or upload your own.
3. Save. The web app appears in your application menu like any other app. "Open" in the manager starts it too.

Settings has client certificates, ad and tracker lists and the About page.

## Build from source

Requires Node.js 22 or newer.

```bash
npm install
npm test          # unit tests
npm start         # run the manager
npm run dist      # AppImage, .deb and .rpm into ./release
```

Building the AppImage needs `libnss3-tools` (its tools are bundled) and the `.rpm` needs `rpm`. The `dev/` folder has a container (`dev/Dockerfile`) with everything, plus checks that run the real Electron under a virtual display: `dev/e2e.sh`, `dev/popup-check.js`, `dev/permission-check.js` and others.

Documentation: [docs/architecture.md](docs/architecture.md), [docs/ad-blocking.md](docs/ad-blocking.md).

## Client certificates and where your data is stored

Some sites ask for a client certificate to log in. Here is exactly what WebAppStars does with it:

- You pick a `.p12` or `.pfx` file in Settings and type its password. The file stays where it is. WebAppStars does not copy it, move it or change it.
- The certificate and its private key are imported by the system's certificate tools (NSS) into your user certificate store, `~/.pki/nssdb`. This is the same store Chrome and Chromium use on Linux, and the only place the certificate and key are kept. WebAppStars keeps no second copy anywhere, and they are never included in a backup.
- The password is never stored. For the few seconds of the import it is written to a temporary file that only you can read (in `$XDG_RUNTIME_DIR`, which is memory based on most systems, otherwise in the temporary folder), handed to the import tool and deleted right after.
- WebAppStars only remembers which certificate you chose for each web app and site, as its public fingerprint, in `~/.config/WebAppStars/cert-choices.json`. No key material is in that file.
- "Remove" in Settings deletes the certificate and its key from the store.

The store that WebAppStars creates has no master password, which is the default of Chrome on Linux too: whoever can read your home folder can read the key, so use disk encryption and a good account password. A store you already protected with a master password has not been tested.

WebAppStars has no password manager and never stores your site passwords. Where everything else lives:

| What | Where |
|---|---|
| Certificates and keys | `~/.pki/nssdb` (the system store, not WebAppStars) |
| Web app list, options and permissions | `~/.config/WebAppStars/apps.json` |
| Logins (cookies and sessions) of each web app | `~/.config/WebAppStars/profiles/<web app>/` |
| Global settings, block list choices, certificate choices | `~/.config/WebAppStars/` (`settings.json`, `blocklists.json`, `cert-choices.json`) |
| Downloaded block lists | `~/.local/share/WebAppStars/filters/` |
| Icons and menu entries | `~/.local/share/icons/` and `~/.local/share/applications/` |
| What the app did (no passwords, no file names, no full addresses) | `~/.local/state/WebAppStars/audit.jsonl` |

Removing a web app deletes its login data, icon and menu entry. A backup (Settings) holds the web app list, icons, options and settings, and no logins or keys.

## Security and responsible use

No telemetry, no auto updater, no code injected into pages. See [docs/security-model.md](docs/security-model.md) for what the app does on the network, how web apps are isolated, what is stored where and the known limits, and [SECURITY.md](SECURITY.md) to report a vulnerability. WebAppStars is a personal desktop tool: please do not use it to deceive, track or spy on people, or to spread malware. Only download it from the releases of this repository and check the checksums.

## Languages

English, Portuguese (Portugal), Portuguese (Brazil), Spanish, French, German and Italian. The language follows your system and can be changed in the manager.

The translations were produced with AI and have not been reviewed by native speakers, so corrections are very welcome. To fix a text, edit `i18n/<code>.json`. To add a language, copy `i18n/en.json` to `i18n/<code>.json`, translate the values (never the keys), and add the language to `src/main/lang.ts`. `npm test` checks that every language file has exactly the same keys as English.

## Desktop compatibility

| Desktop | Session | Status |
|---|---|---|
| GNOME | Wayland | Tested. The unread count needs Ubuntu Dock or Dash to Dock. The window position is not restored |
| GNOME | X11 | Not tested yet. Expected to work, with the window position restored |
| KDE Plasma | Wayland and X11 | Not tested yet. The unread count should show on the task manager. Screen sharing needs the Plasma portal |
| XFCE | X11 | Not tested yet. The window class matches the menu entry (checked under XFCE's window manager). The desktop shortcut gets XFCE's trusted launcher mark. No unread count |
| Cinnamon | X11 | Not tested yet. No unread count expected |
| COSMIC | Wayland | Not tested yet. The newest desktop, so launcher marks and the unread count are unknown |
| MATE, LXQt, Budgie, others | | Not tested yet |

Testers are very welcome: [docs/desktop-testing.md](docs/desktop-testing.md) has a checklist of about ten minutes, and Settings, About has a "Copy diagnostics" button for reports (no names, addresses or folders of your home are included).

## Known limits

- On Wayland a window cannot choose its own position, so only the size is restored (X11 sessions restore both).
- GNOME shows no tray icons by default, so there is none.
- Widevine DRM is not included, so protected video services will not play.
- YouTube video ads are not blocked (see the ad blocking note).
- Screen sharing through the Wayland system portal has not been tested on a real desktop yet (the X11 path has).
- Tested on GNOME Wayland only; other desktops are expected to work for the basics, see the table above.

## Contributing

Bug reports and pull requests are welcome, under the [Code of Conduct](CODE_OF_CONDUCT.md). See [CONTRIBUTING.md](CONTRIBUTING.md) and run `npm test` before sending a change. Security issues: open a private advisory on GitHub rather than a public issue.

## How this project is made

WebAppStars is programmed by AI. The code was written by Claude (Anthropic) working with the maintainer, who decides the features, tests the app on a real desktop and reports what works and what does not. Commits made this way carry a `Co-Authored-By: Claude` line.

An automated test suite and real checks run on every change (`npm test` and the scripts in `dev/`), but do not assume the code has had a full line by line human review. Read it before you rely on it for anything sensitive, and report anything that looks wrong.

## Trademarks and affiliation

WebAppStars is an independent project. It is not affiliated with, endorsed by or sponsored by Rocket.Chat, Google, YouTube, Microsoft, Apple or any other service or product mentioned in the documentation or used in examples. All product names and trademarks belong to their respective owners and are used only to describe compatibility.

## License

[MIT](LICENSE). Electron and Chromium keep their own licenses, included in the packages.
