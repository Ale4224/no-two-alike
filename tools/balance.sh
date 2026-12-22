#!/bin/bash
# five bots side by side, slow and careless to quick and choosy
cd "$(dirname "$0")/.."; d=$(mktemp -d)
i=0; for a in "50 1 1" "32 2 2" "22 3 3" "22 3 4" "15 6 5"; do i=$((i+1)); timeout 110 node tools/sim.js $a "$@" > "$d/$i" 2>&1 & done; wait; cat "$d"/*
