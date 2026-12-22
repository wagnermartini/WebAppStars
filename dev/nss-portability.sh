#!/usr/bin/env bash
# Real check: the bundled NSS tools must work on distributions that have no NSS tools and different NSS versions.
# Builds the bundle in the Debian bookworm dev container, then imports a test certificate in several clean images.
set -uo pipefail
cd "$(dirname "$0")/.."
docker build -q -t webappstars-dev dev >/dev/null
mkdir -p build/ptest
docker run --rm -u "$(id -u):$(id -g)" -v "$PWD":/app -w /app webappstars-dev bash -c '
  set -e
  ./dev/bundle-nss.sh >/dev/null
  openssl req -x509 -newkey rsa:2048 -nodes -keyout build/ptest/k.pem -out build/ptest/c.pem -subj "/CN=Test User" -days 2 2>/dev/null
  openssl pkcs12 -export -inkey build/ptest/k.pem -in build/ptest/c.pem -out build/ptest/t.p12 -name "Test User" -passout pass:secret123 2>/dev/null
  echo "bundle built: $(ls build/nss | wc -l) files, $(du -sh build/nss | cut -f1)"'
for img in debian:bookworm debian:trixie ubuntu:24.04 ubuntu:22.04 fedora:latest; do
  echo "=== $img"
  docker run --rm -v "$PWD/build":/b:ro "$img" sh -c '
    export LD_LIBRARY_PATH=/b/nss HOME=/tmp
    echo "system certutil: $(command -v certutil || echo none)"
    mkdir -p /tmp/db
    /b/nss/certutil -N -d sql:/tmp/db --empty-password 2>&1 | head -2
    printf secret123 > /tmp/pw
    /b/nss/pk12util -i /b/ptest/t.p12 -d sql:/tmp/db -w /tmp/pw 2>&1 | tail -1
    /b/nss/certutil -L -d sql:/tmp/db 2>&1 | grep -E "Test User|error|version" | head -2
    /b/nss/certutil -K -d sql:/tmp/db 2>&1 | grep -E "Test User|error|version" | head -2' 2>&1 | grep -v -E "Pulling|Download|Digest|Status|Unable to find image"
done
