#!/bin/bash
set -eu
mkdir -p /tmp/tmx/{inst,fx}
node -e "for (const [f,u] of Object.entries(require('./studio/audio-sources.json'))) if (/^(inst|fx|kokoro|voices)/.test(f)) console.log('/tmp/tmx/'+f,u)" | xargs -P 6 -n 2 sh -c 'test -s "$1" || curl -Lfs --retry 2 "$2" -o "$1" || echo "Missing $1"' _
