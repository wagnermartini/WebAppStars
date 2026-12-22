#!/usr/bin/env bash
# Real check: downloads one public preset list, enables it, loads it into the blocker and blocks one of its domains.
set -euo pipefail
cd "$(dirname "$0")/.."
npm run build >/dev/null
docker build -q -t webappstars-dev dev >/dev/null
docker run --rm -u "$(id -u):$(id -g)" -v "$PWD":/app -w /app webappstars-dev bash -c '
  export HOME=/tmp/h XDG_CONFIG_HOME=/tmp/c XDG_DATA_HOME=/tmp/d XDG_STATE_HOME=/tmp/s; mkdir -p /tmp/h
  node -e "
    const bl=require(\"./dist/src/main/blocklists.js\"); const {loadBlocker}=require(\"./dist/src/main/blocker.js\"); const fs=require(\"fs\");
    (async()=>{
      bl.setEnabled(\"lowe\", true);
      const e = await bl.update(\"lowe\");
      console.log(\"LISTS-CHECK rules:\", e.rules, \"updated:\", !!e.updated);
      const file = bl.enabledFiles()[0];
      const sample = fs.readFileSync(file,\"utf8\").split(\"\\n\").map(l=>/^(?:0\\.0\\.0\\.0|127\\.0\\.0\\.1)\\s+([a-z0-9.-]+\\.[a-z]+)\$/i.exec(l)).filter(Boolean)[5][1];
      const b = loadBlocker(\"lists\", \"/nonexistent\", bl.enabledFiles());
      console.log(\"LISTS-CHECK blocks\", sample, \"=>\", b.shouldBlock(\"https://\"+sample+\"/ad.js\", \"https://www.example.org/\"));
      console.log(\"LISTS-CHECK own host never blocked =>\", !b.shouldBlock(\"https://\"+sample+\"/\", \"https://\"+sample+\"/\"));
    })().catch(e=>{console.log(\"LISTS-CHECK failed\", e.message); process.exit(1)});"
'
