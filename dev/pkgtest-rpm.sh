#!/usr/bin/env bash
# Installs the .rpm in a clean Fedora container (dependencies from the official repositories) and starts the app.
set -euo pipefail
cd "$(dirname "$0")/.."
docker run --rm -v "$PWD/release":/r:ro fedora:latest bash -c '
  dnf install -y -q /r/webappstars-*.x86_64.rpm xorg-x11-server-Xvfb xauth dbus-x11 >/tmp/dnf.log 2>&1 || { tail -20 /tmp/dnf.log; exit 1; }
  echo "INSTALL ok"; rpm -q webappstars; rpm -q --requires webappstars | head -20
  echo "-- files"; rpm -ql webappstars | grep -E "\.desktop$|\.png$|chrome-sandbox$" | head; echo "-- desktop entry"; grep -E "^(Name|Exec|Icon|StartupWMClass|Categories)" /usr/share/applications/webappstars.desktop; ls -l /opt/WebAppStars/chrome-sandbox; dnf install -y -q procps-ng >/dev/null 2>&1;
  command -v pk12util certutil gdbus
  export HOME=/tmp/h; mkdir -p /tmp/h
  (xvfb-run -a webappstars --no-sandbox >/tmp/run.log 2>&1 &) ; sleep 10
  echo "RUNNING processes: $(pgrep -fc /opt/WebAppStars)"; pgrep -fa "opt/WebAppStars/webappstars" | head -1 | cut -c1-120; grep -viE "dbus|ERROR:" /tmp/run.log | head -5'
