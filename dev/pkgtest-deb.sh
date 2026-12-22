#!/usr/bin/env bash
# Installs the .deb in a clean Debian container (dependencies from the official repositories) and starts the app.
set -euo pipefail
cd "$(dirname "$0")/.."
docker run --rm -v "$PWD/release":/r:ro debian:trixie bash -c '
  export DEBIAN_FRONTEND=noninteractive
  apt-get update -qq >/dev/null && apt-get install -y -qq /r/webappstars_*_amd64.deb xvfb xauth dbus-x11 >/tmp/apt.log 2>&1 || { tail -20 /tmp/apt.log; exit 1; }
  echo "INSTALL ok"; dpkg -s webappstars | grep -E "^(Version|Depends)" | cut -c1-200
  echo "-- files"; dpkg -L webappstars | grep -E "\.desktop$|\.png$|chrome-sandbox$" | head; echo "-- desktop entry"; grep -E "^(Name|Exec|Icon|StartupWMClass|Categories)" /usr/share/applications/webappstars.desktop; ls -l /opt/WebAppStars/chrome-sandbox; apt-get install -y -qq procps >/dev/null 2>&1;
  command -v pk12util certutil gdbus
  export HOME=/tmp/h; mkdir -p /tmp/h
  (xvfb-run -a webappstars --no-sandbox >/tmp/run.log 2>&1 &) ; sleep 10
  echo "RUNNING processes: $(pgrep -fc /opt/WebAppStars)"; pgrep -fa "opt/WebAppStars/webappstars" | head -1 | cut -c1-120; grep -viE "dbus|ERROR:" /tmp/run.log | head -5'
