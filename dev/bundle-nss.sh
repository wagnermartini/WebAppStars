#!/usr/bin/env bash
# Builds build/nss: the NSS tools (certutil, pk12util) plus the NSS and NSPR libraries they need, so the AppImage can
# import certificates on any system, whatever NSS version it has. electron-builder ships the folder as extraResources.
# Needs libnss3-tools installed on the build machine. Build on an OLD baseline (Debian bookworm, see release.yml) so the
# tools only need an old glibc.
set -euo pipefail
cd "$(dirname "$0")/.."
out=build/nss
mkdir -p "$out"
for t in pk12util certutil; do cp -L "$(command -v $t)" "$out/"; done

# Libraries found through ldd, limited to NSS, NSPR and sqlite (glibc and zlib come from the user's system).
for t in certutil pk12util; do
  ldd "$out/$t" | awk '/=> \//{print $3}' | grep -E '/lib(nss3|nssutil3|smime3|ssl3|nspr4|plc4|plds4|sqlite3)\.so' || true
done | sort -u | while read -r lib; do cp -L "$lib" "$out/"; done

# Libraries NSS loads by name at run time (sqlite for the database, and the integrity files), found next to libnss3.
dir=$(dirname "$(ldd "$out/certutil" | awk '/libnss3\.so/{print $3}')")
for f in libsoftokn3.so libfreebl3.so libfreeblpriv3.so libsqlite3.so.0 libsoftokn3.chk libfreebl3.chk libfreeblpriv3.chk; do
  [ -e "$dir/$f" ] && cp -L "$dir/$f" "$out/" || true
done

echo "--- bundled NSS tools"; ls -la "$out"
echo "--- libraries the tools will use (must all come from $out or the system)"
LD_LIBRARY_PATH="$PWD/$out" ldd "$out/certutil" | grep -E "nss|nspr|plc|sqlite|not found" || true
if LD_LIBRARY_PATH="$PWD/$out" ldd "$out/certutil" "$out/pk12util" | grep -q "not found"; then echo "ERROR: a library is missing"; exit 1; fi
