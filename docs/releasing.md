# Branches and releases

WebAppStars has two channels: stable (prod) and test (dev).

| | Stable | Test |
|---|---|---|
| Branch | `main` | `dev` |
| Tag | `v1.2.3` | `v1.2.3-dev.1`, `v1.2.3-dev.2`, and so on |
| Release on GitHub | marked "Latest" | marked "Pre-release", only the 3 newest are kept |
| For | everyone | testers and people who want a change early |

A release candidate, `v1.2.3-rc.1`, is also a pre-release, and is kept.

Each release has the AppImage, the `.deb`, the `.rpm`, a `SHA256SUMS` file and an SBOM. The About page shows the exact version, so a bug report says which channel it came from.

## How the work flows

1. Work happens on `dev`. Every push to `dev` and `main` runs the tests (documentation only changes do not).
2. To test a change, tag the commit on `dev` with the next test version, for example `git tag v1.0.1-dev.1 && git push origin v1.0.1-dev.1`. The Release workflow builds the three packages and publishes a pre-release. The package version is taken from the tag, so nothing needs to be committed.
3. Testers install the pre-release and report back. Fixes go to `dev` and get the next `-dev.N` tag.
4. When the maintainer approves, `dev` is merged into `main` without rewriting history (`git merge --ff-only dev`), `package.json` gets the final version, and the commit is tagged `v1.0.1`.

The workflow refuses a stable tag when the commit is not on `main`, or when `package.json` does not say the same version as the tag. This stops a test build from being published as stable by mistake.

`main` is the public face of the project and may be ahead of the last stable tag: the "Latest" release is what counts as stable.

## Contributing

Pull requests go to `dev`.

## Versions

Semantic versioning: patch (`1.0.1`) for fixes, minor (`1.1.0`) for features, major for changes that break something users rely on. Test builds are numbered after the version they lead to, so `1.0.1-dev.3` is the third test build of the coming `1.0.1`.

## What a release costs

One build is about 5 minutes of a Linux runner (free on a public repository). Do not tag every small change: batch the work, then tag a test build when there is something to test.
