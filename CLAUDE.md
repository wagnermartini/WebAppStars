# CLAUDE.md

Guidance for Claude working in this repository.

## Project
WebAppStars turns websites into dedicated Linux desktop apps (GNOME on Wayland first) using Electron.
Each web app has its own window, icon, `app_id`, persistent session and `.desktop` entry.
See docs/architecture.md.

## Mandatory rules
- Everything in the code base is in English.
- Every action is written to the audit log (`audit.ts`, JSONL) with outcome Allowed, Denied or Error.
- Every user interface supports multiple languages (en, pt-PT), light/dark theme and a custom theme.
- Real checks that need Electron run in the dev container (dev/Dockerfile); the host has no GTK libraries.
- No password manager, no secrets in the repository, no telemetry.

## Layout
| Folder | Content |
|---|---|
| src/main | Electron main process |
| src/preload | typed bridge for the manager UI |
| src/renderer | manager UI |
| i18n | en.json, pt-PT.json |
| tests | plain Node test runner |
| docs | architecture and plans |

## Commands
- `npm install`
- `npm run build` compiles TypeScript
- `npm test` runs the tests
- `npm start` runs the app
- `npm run dist` builds the AppImage

## Invariants (do not break)
- Web app windows: contextIsolation on, nodeIntegration off, sandbox on, no preload for remote content.
- Permissions are denied unless allowed for that web app.
- Links outside the web app origin open in the system browser.
- Never write secrets or credentials to the audit log.

## Testing expectations
- `npm test` must end with ALL TESTS PASSED before committing.
- Wayland behaviour (icon grouping, notifications, badge) is verified manually on GNOME and documented.
- CI follows the github-ci-standards skill (batch pushes, documentation pushes skip CI, SBOM per release).

## CI and releases
- `.github/workflows/ci.yml`: Linux only, `npm ci` and `npm test`; documentation only pushes (`docs/**`, `*.md`) are skipped; pull request runs are cancelled when superseded.
- `.github/workflows/release.yml`: runs on `v*` tags and manual runs only; builds the AppImage, generates a CycloneDX SBOM and a SHA-256 manifest and attaches all three to the GitHub release.
- Batch work into few pushes; no macOS or Windows jobs; artifacts that only pass between jobs use `retention-days: 1`; no `actions/cache` without a reason.

## Branches and releases
- `main` is stable (prod) and `dev` is for testing. Work and push on `dev`. Never release a stable tag, or merge `dev` into `main`, without the maintainer's approval.
- Test builds: tag `dev` with `vX.Y.Z-dev.N` and push the tag. Stable: fast forward merge `dev` into `main` (`git merge --ff-only dev`), set the final version in `package.json`, tag `vX.Y.Z`. The Release workflow enforces this. See docs/releasing.md.
- The maintainer tests the pre-releases on his own desktop; ask him for the result before promoting.

## CI rules (Wagner's standards)
- Documentation only pushes do not run CI (`paths-ignore`). Batch work into few pushes; tag a test build only when there is something to test.
- No Actions artifacts between jobs (the release workflow is a single job); if one is ever needed, `retention-days: 1`. No `actions/cache` without a reason.
- Every release, stable or test, carries a CycloneDX SBOM next to the packages and in the checksums file.
- Say what a new job or tool costs per push before adding it. Dependabot version updates, if enabled: monthly, one group per ecosystem, small pull request limit.
