#!/usr/bin/env bash
# Real Electron under a virtual display in a container; screenshots go to ./out
set -euo pipefail
cd "$(dirname "$0")/.."
npm run build >/dev/null
docker build -q -t webappstars-dev dev >/dev/null
mkdir -p out
docker run --rm -u "$(id -u):$(id -g)" -v "$PWD":/app -w /app webappstars-dev bash -c '
  export HOME=/tmp/h XDG_CONFIG_HOME=/tmp/c XDG_STATE_HOME=/tmp/s XDG_DATA_HOME=/tmp/d LANG=en_US.UTF-8
  mkdir -p /tmp/h/Desktop
  timeout 60 xvfb-run -a node_modules/electron/dist/electron dev/e2e.js --no-sandbox 2>&1 | grep -v "dbus\|ERROR:" 
'
