#!/bin/sh
set -eu
cd "$(dirname "$0")"
xcrun clang -mmacosx-version-min=13 -O2 -Wall -fobjc-arc -framework AppKit native/Observer.m -o native/YanamiCodexObserver
node build.mjs
