# Security policy

## Supported versions

Only the latest release is supported. Please update before reporting.

## Reporting a vulnerability

Please do not open a public issue for a security problem.

Use GitHub's private reporting instead: open the Security tab of this repository, choose "Report a vulnerability" and describe the problem. Only the maintainer can see it.

Please include:

- the WebAppStars version (Settings, About), your Linux distribution and desktop, and whether you use Wayland or X11;
- what you did, what you expected and what happened;
- how serious you think it is and what an attacker could gain.

Do not send passwords, tokens, certificates or private keys. The log at `~/.local/state/WebAppStars/audit.jsonl` is useful and contains no secrets, but read it before you share it.

This project is maintained in spare time, so replies are best effort and there is no guaranteed response time. Reports are handled privately, fixed first and disclosed afterwards, and you are credited if you wish.

## What is in scope

- WebAppStars itself: the window and navigation rules, permissions, session isolation between web apps, certificate import, backup and restore, downloads, block lists, and the packages built from this repository.

## What is out of scope

- Vulnerabilities in a website you open with WebAppStars: report those to the website.
- Vulnerabilities in Electron or Chromium: report them upstream. WebAppStars updates Electron regularly and a fix arrives in a new release.
- Problems that need an attacker who already controls your user account or your computer.

## How WebAppStars protects you, and its limits

See [docs/security-model.md](docs/security-model.md): what the app does and does not do (no backdoors, dormant code, mining or credential theft), what it does on the network, how web apps are isolated, what is stored where, the known risks and how releases are built and checked.

## Misuse

WebAppStars is a personal desktop tool and has no feature to monitor people, hide itself or control a computer remotely. If you find the code or a modified copy being used to deceive, track or harm people, or to spread malware, report it to GitHub. If it looks like a weakness in this project that makes such abuse easier, report it here, privately, as a vulnerability.
