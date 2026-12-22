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

## Security and responsible use

No telemetry, no auto updater, no code injected into pages. See [docs/security-model.md](docs/security-model.md) for what the app does on the network, how web apps are isolated, what is stored where and the known limits, and [SECURITY.md](SECURITY.md) to report a vulnerability. WebAppStars is a personal desktop tool: please do not use it to deceive, track or spy on people, or to spread malware. Only download it from the releases of this repository and check the checksums.

## Languages

English, Portuguese (Portugal), Portuguese (Brazil), Spanish, French, German and Italian. The language follows your system and can be changed in the manager.

The translations were produced with AI and have not been reviewed by native speakers, so corrections are very welcome. To fix a text, edit `i18n/<code>.json`. To add a language, copy `i18n/en.json` to `i18n/<code>.json`, translate the values (never the keys), and add the language to `src/main/lang.ts`. `npm test` checks that every language file has exactly the same keys as English.

## Known limits

- On Wayland a window cannot choose its own position, so only the size is restored (X11 sessions restore both).
- GNOME shows no tray icons by default, so there is none.
- Widevine DRM is not included, so protected video services will not play.
- YouTube video ads are not blocked (see the ad blocking note).
- Tested on GNOME Wayland only; KDE, XFCE and others are expected to work for the basics but are untested.

## Contributing

Bug reports and pull requests are welcome, under the [Code of Conduct](CODE_OF_CONDUCT.md). See [CONTRIBUTING.md](CONTRIBUTING.md) and run `npm test` before sending a change. Security issues: open a private advisory on GitHub rather than a public issue.

## How this project is made

WebAppStars is programmed by AI. The code was written by Claude (Anthropic) working with the maintainer, who decides the features, tests the app on a real desktop and reports what works and what does not. Commits made this way carry a `Co-Authored-By: Claude` line.

An automated test suite and real checks run on every change (`npm test` and the scripts in `dev/`), but do not assume the code has had a full line by line human review. Read it before you rely on it for anything sensitive, and report anything that looks wrong.

## Trademarks and affiliation

WebAppStars is an independent project. It is not affiliated with, endorsed by or sponsored by Rocket.Chat, Google, YouTube, Microsoft, Apple or any other service or product mentioned in the documentation or used in examples. All product names and trademarks belong to their respective owners and are used only to describe compatibility.

## License

[MIT](LICENSE). Electron and Chromium keep their own licenses, included in the packages.
