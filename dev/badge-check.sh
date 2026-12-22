#!/usr/bin/env bash
# Real check: emits the launcher count on a session bus and reads it back with dbus-monitor.
set -euo pipefail
cd "$(dirname "$0")/.."
npm run build >/dev/null
docker build -q -t webappstars-dev dev >/dev/null
docker run --rm -u "$(id -u):$(id -g)" -v "$PWD":/app -w /app webappstars-dev bash -c '
  dbus-run-session -- bash -c "
    dbus-monitor \"type=signal,interface=com.canonical.Unity.LauncherEntry\" > /tmp/mon.log 2>&1 &
    sleep 1
    node -e \"const l=require(\\\"./dist/src/main/launcher.js\\\"); l.setCount(\\\"chat\\\",3).then(ok=>{console.log(\\\"emit ok:\\\",ok); return l.setCount(\\\"chat\\\",0)}).then(()=>process.exit(0))\"
    sleep 1; grep -E \"application://|int64|boolean\" /tmp/mon.log"
'
