#!/bin/sh
# Ten evenly spaced pictures per dive: five on the safe line, five on the risky line. sh tests/ten.sh <folder>
out=${1:-tests/out/ten}
for l in 1 2 3; do
  node tests/play.mjs level=$l bot=cautious q=high at=6,20,34,48,62 frames=1 out=$out &
  node tests/play.mjs level=$l bot=risky q=high at=4,16,28,40,52 frames=1 out=$out & wait
done
