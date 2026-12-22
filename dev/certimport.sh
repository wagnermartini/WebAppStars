#!/usr/bin/env bash
# Checks the certificate import end to end: makes a .p12, imports it with the compiled certstore, lists and removes it.
set -euo pipefail
cd "$(dirname "$0")/.."
npm run build >/dev/null
docker build -q -t webappstars-dev dev >/dev/null
docker run --rm -u "$(id -u):$(id -g)" -v "$PWD":/app -w /app webappstars-dev bash -c '
  export HOME=/tmp/h XDG_STATE_HOME=/tmp/s; mkdir -p /tmp/h /tmp/x
  openssl req -x509 -newkey rsa:2048 -nodes -keyout /tmp/x/k.pem -out /tmp/x/c.pem -subj "/CN=Test User" -days 2 2>/dev/null
  openssl pkcs12 -export -inkey /tmp/x/k.pem -in /tmp/x/c.pem -out /tmp/x/t.p12 -name "Test User" -passout pass:secret123 2>/dev/null
  node -e "
    const c=require(\"./dist/src/main/certstore.js\");
    (async()=>{
      console.log(\"wrong:\", JSON.stringify(await c.importP12(\"/tmp/x/t.p12\",\"nope\")));
      console.log(\"import:\", JSON.stringify(await c.importP12(\"/tmp/x/t.p12\",\"secret123\")));
      console.log(\"list:\", JSON.stringify(await c.list()));
      console.log(\"remove:\", await c.removeCert(\"Test User\"), JSON.stringify(await c.list()));
    })();"
  grep -c secret123 /tmp/s/WebAppStars/audit.jsonl || echo "password not in audit log"
'
