#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
# E2E: arclen ramal poll once → drop box file (mock health via real or stub).
set -euo pipefail
cd "$(dirname "$0")/.."

DROP=$(mktemp -d)
trap 'rm -rf "$DROP"' EXIT

if [ -f dist/arclen.js ]; then
  ARCLEN=(node dist/arclen.js)
elif command -v npx >/dev/null 2>&1; then
  ARCLEN=(npx --yes tsx src/index.ts)
else
  echo "FAIL: need dist/arclen.js or tsx" >&2
  exit 1
fi

export ARCLEN_RAMAL_DROP_ROOT="$DROP"
export RAMAL_BIN="${RAMAL_BIN:-/bin/false}"

echo "E2E: ramal poll once into $DROP"
"${ARCLEN[@]}" ramal poll once --id e2e-poll --drop-root "$DROP" | tee "$DROP/out.txt"
test -d "$DROP/poll"
ls "$DROP/poll"/poll-*-once.json >/dev/null
grep -q "Classification:" "$DROP/out.txt"
echo "E2E PASS: ramal poll once"
