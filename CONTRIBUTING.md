# Contributing to WebAppStars

Thank you for helping. Bug reports, translations, documentation and code are all welcome. Everyone taking part is expected to follow the [Code of Conduct](CODE_OF_CONDUCT.md), which also covers malware, spying and misleading copies.

## Reporting a bug

Open an issue and say: the WebAppStars version (Settings, About), your distribution, desktop and whether it is Wayland or X11, what you did and what happened. The lines of `~/.local/state/WebAppStars/audit.jsonl` around the problem help a lot. They contain no passwords, but check them before pasting. For security problems do not open an issue, see [SECURITY.md](SECURITY.md).

## Translations

Edit `i18n/<code>.json`, or add a language: copy `i18n/en.json`, translate the values (never the keys) and add the language to `src/main/lang.ts`. `npm test` checks that every language has exactly the same keys as English. Native speaker corrections to the existing translations are especially welcome.

## Code

Requirements: Node.js 22 or newer.

```bash
npm install
npm test       # must end with ALL TESTS PASSED
npm start      # run the manager
```

Electron needs desktop libraries. On a server or in CI use the container in `dev/Dockerfile`; the scripts in `dev/` (`e2e.sh`, `*-check.js`) run the real app under a virtual display.

Rules that keep the project safe and consistent:

- Code, comments, commit messages and documentation are in English. User visible text goes in `i18n/*.json` for every language, never hard coded.
- Do not weaken the web app windows: `contextIsolation` on, `nodeIntegration` off, `sandbox` on, no preload for remote pages. Permissions stay denied unless the user allows them for that web app.
- Never write secrets, credentials or full URLs to the audit log.
- Colours come from CSS variables so the themes keep working.
- Add or update a test for every change, and a real check in `dev/` when the behaviour needs the real Electron.
- Keep changes small, with a clear commit message.

## What will not be accepted

To keep the app trustworthy, a pull request will be declined if it adds any of these:

- telemetry, usage statistics or crash reports sent anywhere, or any network access the user did not start;
- covert data collection, tracking or fingerprinting;
- remote access or control, or any way to run code received from a server;
- capturing or storing passwords, tokens or other credentials;
- ways to hide the app, to disguise it or to evade antivirus or security tools;
- features aimed at monitoring other people without their knowledge.

## Contributions made with AI

Allowed, as this project is itself made that way. Say so in the pull request, and make sure you have run the tests and understand what the change does.

## License

By contributing you agree that your contribution is released under the project's [MIT license](LICENSE).
