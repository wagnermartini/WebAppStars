#!/usr/bin/env bash
# Real mTLS check: HTTPS server requiring a client certificate, Electron under Xvfb in a container.
# Needs /tmp/mtls with ca/srv/cli material, server.mjs and an NSS db in /tmp/mtls/home/.pki/nssdb.
set -euo pipefail
cd "$(dirname "$0")/.."
docker run --rm -v "$PWD":/app -v /tmp/mtls:/w -w /app webappstars-dev bash -c '
  export HOME=/w/home XDG_CONFIG_HOME=/tmp/c XDG_STATE_HOME=/tmp/s XDG_DATA_HOME=/tmp/d
  mkdir -p /tmp/c/WebAppStars
  echo "[{\"id\":\"mtls\",\"name\":\"MTLS\",\"url\":\"https://127.0.0.1:8443/\"}]" > /tmp/c/WebAppStars/apps.json
  (cd /w && node server.mjs > /tmp/server.log 2>&1 &)
  sleep 1
  for i in 1 2; do
    echo "--- run $i"
    timeout 12 xvfb-run -a node_modules/electron/dist/electron . --no-sandbox --enable-logging=stderr --v=0 --app mtls >/tmp/e$i.log 2>&1 || true
  done
  echo "--- server log"; cat /tmp/server.log; ss -ltn 2>/dev/null | grep 8443
  grep -v dbus /tmp/e1.log | head -15; grep -v dbus /tmp/e1.log | head -15; echo "--- audit"; cat /tmp/s/WebAppStars/audit.jsonl
' 2>&1 | tail -25
