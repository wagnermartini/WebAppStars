#!/usr/bin/env bash
# Copies the NSS tools into build/nss so electron-builder ships them next to the app (extraResources).
# Needs libnss3-tools installed (apt) on the build machine.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p build/nss
for t in pk12util certutil; do cp "$(command -v $t)" build/nss/; done
ls -la build/nss
