#!/usr/bin/env bash
# E2E dry-run for ARC-ORCA R2 (stub).
set -euo pipefail
cd "$(dirname "$0")/.."

if [ -f dist/arclen.js ]; then
  ARCLEN=(node dist/arclen.js)
elif command -v npx >/dev/null 2>&1; then
  ARCLEN=(npx --yes tsx src/index.ts)
else
  echo "FAIL: need dist/arclen.js or tsx" >&2
  exit 1
fi

export ORCA_STUB=1
echo "E2E: orca status (stub)"
"${ARCLEN[@]}" orca status | tee /tmp/orca-e2e-status.txt
grep -q "Reachable: true" /tmp/orca-e2e-status.txt

echo "E2E: orca workspaces (stub)"
"${ARCLEN[@]}" orca workspaces | tee /tmp/orca-e2e-ws.txt
grep -q "Workspaces:" /tmp/orca-e2e-ws.txt

echo "E2E: orca open (stub)"
"${ARCLEN[@]}" orca open --path /tmp | tee /tmp/orca-e2e-open.txt
grep -q "ORCA_STUB open" /tmp/orca-e2e-open.txt

echo "E2E PASS: orca-control stub"
