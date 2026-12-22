#!/usr/bin/env bash
# Creates throwaway CA, server and client certificates plus an NSS db in /tmp/mtls for dev/mtls.sh.
set -euo pipefail
mkdir -p /tmp/mtls/home && cd /tmp/mtls
cp "$(dirname "$(readlink -f "$0")")/mtls-server.mjs" server.mjs
openssl req -x509 -newkey rsa:2048 -nodes -keyout ca.key -out ca.crt -subj "/CN=Test CA" -days 2 2>/dev/null
openssl req -newkey rsa:2048 -nodes -keyout srv.key -out srv.csr -subj "/CN=127.0.0.1" 2>/dev/null
printf "subjectAltName=IP:127.0.0.1" > ext
openssl x509 -req -in srv.csr -CA ca.crt -CAkey ca.key -CAcreateserial -out srv.crt -days 2 -extfile ext 2>/dev/null
openssl req -newkey rsa:2048 -nodes -keyout cli.key -out cli.csr -subj "/CN=Test Client" 2>/dev/null
openssl x509 -req -in cli.csr -CA ca.crt -CAkey ca.key -CAcreateserial -out cli.crt -days 2 2>/dev/null
openssl pkcs12 -export -in cli.crt -inkey cli.key -out cli.p12 -passout pass:test
chmod -R a+rwX /tmp/mtls
docker run --rm -v /tmp/mtls:/w debian:stable-slim sh -c 'apt-get update -qq >/dev/null && apt-get install -y -qq libnss3-tools >/dev/null 2>&1 && mkdir -p /w/home/.pki/nssdb && certutil -N -d sql:/w/home/.pki/nssdb --empty-password && pk12util -i /w/cli.p12 -d sql:/w/home/.pki/nssdb -W test && certutil -A -d sql:/w/home/.pki/nssdb -n ca -t "C,," -i /w/ca.crt && chmod -R a+rwX /w/home'
