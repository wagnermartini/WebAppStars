# Security model

What WebAppStars protects, what it does not, and how to use it safely. Written from the code, not from intentions: each statement can be checked in `src/main`.

## What the app does on the network

WebAppStars itself sends no telemetry, no crash reports and no usage statistics, and it has no auto updater. The main process opens connections in only two places, both started by the user:

- icon detection (`icons.ts`): when you add or edit a web app, it fetches the page and its icons from the address you typed (and, if that fails, from the site root and parent domain). It refuses private and local addresses found in a page;
- block lists (`blocklists.ts`): the lists you switch on in Settings are downloaded over https and refreshed about once a week. Their text is only parsed as rules, never executed.

Everything else is the web app's own traffic, plus Chromium's download of spell check dictionaries from Google servers the first time a language is used.

## What the app does not do

By design, and checked by an automated test (`security guardrails` in `tests/run.ts`), WebAppStars has:

- no backdoor, no hidden account or hard coded credential, no remote control and no listening server;
- no dormant or delayed behavior and nothing that could take part in DDoS attacks, spam, scanning or traffic relaying;
- no cryptocurrency mining and no use of your computer for anyone else's benefit;
- no collection of credentials, secrets, files, history or personal information, and nothing sent anywhere without you starting it;
- no code downloaded and executed, and no scripts or styles injected into the pages you open.

The test fails if the code gains a new network call, a new place that starts programs, a server, evaluated or injected code, telemetry, mining keywords or a new web address, so a change like that cannot slip in unnoticed. It is a safety net for reviewers, not a proof of absence: read the code and the changes you depend on.

## Isolation

- Every web app has its own profile folder and session. Cookies, logins and certificate choices are never shared between web apps.
- Web app windows run with `contextIsolation` on, `nodeIntegration` off and the Chromium sandbox on. Remote pages never get a preload script. Only the local manager window has one, and it exposes a short list of fixed calls.
- Permissions are decided per web app (notifications and full screen on, camera, microphone, location, clipboard reading and screen sharing off). Anything not offered in the manager is always denied.
- Navigation stays on the web app's own site, a short list of sign in hosts (Google, Microsoft, Apple) and the sites you list. Login pop-ups open inside the app with the same session. Other links open in your browser.

## What the app runs

The app does not evaluate downloaded or user supplied code, and it does not inject scripts or styles into pages. It starts a small fixed set of system tools with fixed arguments (`gdbus`, `gio`, `update-desktop-database`, `gtk-update-icon-cache`, and the NSS tools `certutil` and `pk12util`), and re-launches itself to open a web app. Web app ids are validated (`[a-z0-9-]`) before they appear in a command or a path.

## Your data

- Settings, web app list and block list choices live in `~/.config/WebAppStars`, sessions in `~/.config/WebAppStars/profiles/<web app>`, icons and menu entries in the usual XDG folders.
- Client certificates are imported by the NSS tools into your user certificate store (`~/.pki/nssdb`, shared with Chromium). The `.p12` file you pick is only read, never copied or changed. The certificate and its key live only in that store; WebAppStars keeps no second copy and never writes them to a backup. The import password is held only in a private temporary file (mode 0600, in `$XDG_RUNTIME_DIR` or the temporary folder) for the duration of the import and deleted right after. The store WebAppStars creates has no master password, like Chrome's default on Linux, so disk encryption matters.
- The audit log (`~/.local/state/WebAppStars/audit.jsonl`) records what the app did (launch, permission decisions, downloads, imports) with the outcome. It never records passwords, tokens, file names or full addresses.
- A backup holds web app names, addresses, icons and options, block list choices and interface settings. It holds no logins and no keys. It is a plain JSON file readable by you only (mode 0600).

## Limits and risks you should know

- A web app window has no address bar. A hostile or careless web app definition could point at a look alike of a site you trust. Only add web apps for sites you would open in a browser, and check the address in the web app list.
- A backup file can add web apps for any address. When you restore, WebAppStars shows the addresses first. Treat backups from other people like software you are about to install.
- Chromium and Electron are updated by releasing a new WebAppStars version. Install updates; there is no automatic update.
- WebAppStars has not had an independent security review. Parts of it are covered by automated tests and by real checks that run the app, but that is not a substitute for one.

## Supply chain

- Official packages are the files attached to the releases of this repository, built by the project's workflow from the tagged source. Each release has a `SHA256SUMS` file and an SBOM in CycloneDX format. Check a download with `sha256sum -c`.
- Dependencies are few and pinned by `package-lock.json`; CI installs with `npm ci`.
- The shipped app has no npm runtime dependencies; only build tools (electron-builder and its dependencies) are installed at build time. `package.json` has `overrides` that force patched versions of four libraries that electron-builder still pins to older releases (`semver`, `tar`, `plist`, `minimatch`), so `npm audit` reports no known vulnerabilities. Remove an override when electron-builder updates that library itself; the three packages are built and installed in clean systems to check that nothing broke.
- Unofficial builds, mirrors and repackaged copies are not supported and not endorsed. If you did not get the file from the releases page, check it against the checksums or build from source.

## Responsible use

WebAppStars is a personal desktop tool. It has no hidden mode, no remote control, no way to read other users' data and no feature meant to monitor people. Please do not use it, or modify it, to deceive people (for example to imitate another site's login), to track or spy on someone, or to spread malware.

An open source license cannot forbid that, and this one (MIT) does not try to; being free software means anyone can use it for any purpose. What this project can do is decide what it accepts: contributions that add telemetry, covert data collection, remote access, credential capture, ways to hide the app or to evade detection are not accepted. See [CONTRIBUTING.md](../CONTRIBUTING.md). Misuse of the code in the wild can be reported to GitHub.
