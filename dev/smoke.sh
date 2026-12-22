#!/usr/bin/env bash
# Runs the real Electron binary under a virtual display in a container and opens a local web app.
set -euo pipefail
cd "$(dirname "$0")/.."
docker build -q -t webappstars-dev dev >/dev/null
docker run --rm -v "$PWD":/app -w /app webappstars-dev bash -c '
  set -e
  export XDG_CONFIG_HOME=/tmp/c XDG_STATE_HOME=/tmp/s HOME=/tmp/h
  mkdir -p /tmp/c/WebAppStars /tmp/www && echo "<title>hello</title><h1>ok</h1>" > /tmp/www/index.html
  (cd /tmp/www && node -e "require(\"http\").createServer((q,r)=>{r.setHeader(\"content-type\",\"text/html\");r.end(require(\"fs\").readFileSync(\"index.html\"))}).listen(8099,\"127.0.0.1\")" &)
  echo "[{\"id\":\"demo\",\"name\":\"Demo\",\"url\":\"http://127.0.0.1:8099\"}]" > /tmp/c/WebAppStars/apps.json
  sleep 1
  timeout 15 xvfb-run -a node_modules/electron/dist/electron . --no-sandbox --app demo &
  sleep 8
  xvfb-run -a true >/dev/null 2>&1 || true
  cat /tmp/s/WebAppStars/audit.jsonl
' 2>&1 | tail -15
