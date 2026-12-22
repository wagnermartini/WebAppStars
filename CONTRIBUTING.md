# Contributing to WebAppStars

Thank you for helping. Bug reports, translations, documentation and code are all welcome. Everyone taking part is expected to follow the [Code of Conduct](CODE_OF_CONDUCT.md), which also covers malware, spying and misleading copies.

## Reporting a bug

Open an issue and say: the WebAppStars version (Settings, About), your distribution, desktop and whether it is Wayland or X11, what you did and what happened. The lines of `~/.local/state/WebAppStars/audit.jsonl` around the problem help a lot. They contain no passwords, but check them before pasting. For security problems do not open an issue, see [SECURITY.md](SECURITY.md).

## Testing on other desktops

Testing on KDE Plasma, XFCE, Cinnamon, COSMIC and other desktops is one of the most useful contributions. Follow [docs/desktop-testing.md](docs/desktop-testing.md) and open a "Compatibility report" issue.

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
- Open pull requests against the `dev` branch (see [docs/releasing.md](docs/releasing.md)).

## What will not be accepted

To keep the app trustworthy, a pull request will be declined, and the author may be removed from the project, if it adds any of these:

- backdoors: hidden accounts, hard coded credentials, secret commands, or any way for someone to access or control a user's computer or web apps;
- dormant or delayed behavior: code that does nothing until a date, a remote signal or a condition, "sleeper" features, and anything that could turn installations into a botnet, for example to carry out DDoS attacks, send spam, scan networks or relay other people's traffic;
- cryptocurrency mining, or any use of the user's CPU, GPU, memory or network connection for someone else's benefit;
- theft or collection of credentials, passwords, tokens, cookies, keys, certificates, files, browsing history or any personal information, and sending any of it anywhere;
- telemetry, usage statistics or crash reports sent anywhere, or any network access the user did not start;
- code that downloads and runs other code, or updates the app from an unverified source;
- covert tracking, fingerprinting or monitoring of people without their knowledge;
- ways to hide the app, disguise it or evade antivirus and security tools;
- features whose main purpose is illegal, fraudulent or to harm people, or to use a service without authorization.

Some of this is checked automatically: the test "security guardrails" in `tests/run.ts` fails when the code gains a new network call, a new place that starts programs, a listening server, evaluated code, injected scripts, telemetry, mining keywords or a new web address. If your change needs one of these for a good reason, say why in the pull request and update that test deliberately, so a reviewer sees it.

## Contributions made with AI

Allowed, as this project is itself made that way. Say so in the pull request, and make sure you have run the tests and understand what the change does.

## License

By contributing you agree that your contribution is released under the project's [MIT license](LICENSE).
