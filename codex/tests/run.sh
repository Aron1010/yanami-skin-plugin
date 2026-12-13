#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node --check session.mjs
node --check studio.js
node tests/state.cjs
node tests/opening.cjs
/usr/bin/python3 -I -B manage.py verify
probe="$(mktemp -d)"
trap 'rm -f "$probe/observer" "$probe/simulated.sh";rmdir "$probe"' EXIT
printf 'sleep 1\n' > "$probe/simulated.sh"
xcrun clang -O2 -fobjc-arc -framework AppKit tests/launch.m -o "$probe/observer"
"$probe/observer" "$probe/simulated.sh"
