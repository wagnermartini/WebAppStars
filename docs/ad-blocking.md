# Ad and tracker blocking: what it does, its limits and options

Reference note, written after testing on a real GNOME desktop (December 2026).

## What WebAppStars does today

- Blocking is optional per web app (checkbox "Block ads and trackers", off by default).
- Block lists are global and live in Settings (`src/main/blocklists.ts`): presets (Peter Lowe's, AdGuard DNS, StevenBlack hosts, EasyList, EasyPrivacy, all off by default) and the user's own https lists.
- Enabled lists are downloaded to `~/.local/share/WebAppStars/filters/` and refreshed in the background when older than a week. A web app picks up new lists the next time it starts.
- The blocker (`src/main/blocker.ts`) cancels sub requests by host name, in `session.webRequest.onBeforeRequest`. It understands only `||domain^` rules (with optional `$third-party`), `@@||domain^` exceptions and hosts file lines. Everything else (cosmetic filters, URL path rules, other options) is ignored.
- The main frame and the web app's own host are never blocked. Downloaded text is only parsed, never executed.
- The audit log records `blocker.enable` (rules loaded), `request.block` (aggregate counts) and `blocklist.*` actions.

## What it can and cannot do

Works well: banners, trackers and analytics served from separate ad servers. Confirmed on a news site full of banners and trackers, with the AdGuard and Peter Lowe lists.

Does not work:

- YouTube video ads. They are part of the video stream and served from the same hosts as the video; YouTube also decides on its side when to show them. A host based filter cannot separate them from normal video.
- Empty ad spaces. Hiding the placeholder boxes needs cosmetic filters, which are not supported.
- Anything that depends on URL path or content rules, which is most of EasyList. Only its domain rules are used.

## Why YouTube is hard

Blocking YouTube ads needs an engine in the style of uBlock Origin: cosmetic filtering plus scriptlets that change the page's code while it runs, with filter lists updated almost daily because YouTube keeps changing and actively fights blockers. Any solution is a moving target and can break for days at a time.

The uBlock Origin browser extension cannot be used inside the app. Electron only supports part of the browser extension APIs and uBlock Origin depends on ones that are missing (not tested here, stated from knowledge).

## Options considered

1. Keep the current host based blocking (chosen). Simple, low risk, good for ordinary sites, does nothing useful on YouTube.
2. Add a full engine, for example the Ghostery adblocker library for Electron. It reads uBlock style lists, hides ad spaces and applies the YouTube specific filters, so it could stop some YouTube ads, with no guarantee. Costs: it injects a script into every page, which weakens the rule of not running our code in remote pages; it can break sites; YouTube changes can break it. If tried, make it a separate per web app option, so other sites are not affected.
3. Outside the app: YouTube Premium, or YouTube in a normal browser with uBlock Origin.

Decision: stay with option 1. Revisit option 2 only if YouTube inside the app becomes important enough to accept the risks.

## How to test blocking

- Open a web app on an ad heavy news site with blocking off, then on, with one list enabled in Settings, and compare.
- Check that the lists were loaded: `grep -E "blocker.enable|request.block|blocklist" ~/.local/state/WebAppStars/audit.jsonl | tail`. `blocker.enable` shows the number of rules; around 33 means only the bundled base list was loaded and the downloaded lists were not.
- Online ad block test pages come and go. d3ward.github.io/toolz/adblock.html is archived and no longer runs a test. Others (canyoublockit.com, adblock-tester.com) were suggested but not verified.
- Automated check of the download and the engine: `dev/lists-check.sh` (downloads one public list in a container, enables it, blocks one of its domains and confirms the web app's own host is never blocked).

## Where the code is

| File | Content |
|---|---|
| `src/main/blocker.ts` | rule parser and request matching |
| `src/main/blocklists.ts` | presets, custom lists, download, refresh |
| `src/main/index.ts` | hooks the blocker into the web app session |
| `src/main/manager.ts`, `src/renderer/*` | Settings page and IPC |
| `lists/default.txt` | bundled base list (33 rules) |
