#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
# E2E: arclen ramal dispatch → list/status against a local mock Ramal HTTP surface.
# Contract: docs/specs/SPEC_20261204T223500Z_ARCLENGTH_RAMAL_FIRST_INTEGRATION.md
# Intended to run on the VPS for the Ramal-first validation lane.
set -euo pipefail

cd "$(dirname "$0")/.."

JOB_ID="${RAMAL_E2E_JOB_ID:-e2e-job-arclen-001}"
PORT="${RAMAL_E2E_PORT:-18787}"
STATUS_PORT="${RAMAL_E2E_STATUS_PORT:-18877}"
WORKDIR="$(mktemp -d)"
trap 'rm -rf "$WORKDIR"; kill ${MOCK_PID:-} ${STATUS_PID:-} 2>/dev/null || true' EXIT

if ! command -v node >/dev/null 2>&1; then
  echo "FAIL: node is required for the Ramal E2E mock" >&2
  exit 1
fi

if [ ! -f dist/arclen.js ] && [ ! -f package.json ]; then
  echo "FAIL: run from extensions/cli after install" >&2
  exit 1
fi

# Prefer built CLI; fall back to tsx/vitest-less node invocation via npm bin.
ARCLEN_BIN=""
if [ -f dist/arclen.js ]; then
  ARCLEN_BIN=(node dist/arclen.js)
elif command -v npx >/dev/null 2>&1 && [ -f src/index.ts ]; then
  ARCLEN_BIN=(npx --yes tsx src/index.ts)
else
  echo "FAIL: dist/arclen.js missing and tsx fallback unavailable — build the CLI first" >&2
  exit 1
fi

cat > "$WORKDIR/mock-central.mjs" <<'EOF'
import http from "node:http";

const jobId = process.env.JOB_ID;
const port = Number(process.env.PORT);

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://127.0.0.1:${port}`);
  if (req.method === "POST" && url.pathname === "/v0/despachos") {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const body = Buffer.concat(chunks).toString("utf8");
    let parsed = {};
    try {
      parsed = JSON.parse(body);
    } catch {
      parsed = {};
    }
    const requested =
      parsed?.body?.job_id || parsed?.body?.jobId || jobId;
    const payload = {
      ok: true,
      delivered_to: [parsed.to || "ramal-worker"],
      federated: false,
      errors: [],
      envelope: {
        id: "despacho-e2e-001",
        from: parsed.from || "arclen",
        to: parsed.to || "ramal-worker",
        type: parsed.type || "worker.spawn",
        body: {
          ...(parsed.body || {}),
          job_id: requested,
        },
      },
    };
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify(payload));
    return;
  }
  res.writeHead(404, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ error: "not found" }));
});

server.listen(port, "127.0.0.1", () => {
  process.stdout.write(`mock-central:${port}\n`);
});
EOF

cat > "$WORKDIR/mock-status.mjs" <<'EOF'
import http from "node:http";

const jobId = process.env.JOB_ID;
const port = Number(process.env.PORT);

const payload = {
  worker: {
    open_count: 0,
    closed_count: 1,
    open: [],
    closed: [
      {
        job_id: jobId,
        status: "done",
        runtime: "arclength",
        owner: "e2e",
        exit_code: 0,
      },
    ],
  },
};

const server = http.createServer((req, res) => {
  const url = new URL(req.url || "/", `http://127.0.0.1:${port}`);
  if (req.method === "GET" && url.pathname === "/status/api.json") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify(payload));
    return;
  }
  res.writeHead(404, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ error: "not found" }));
});

server.listen(port, "127.0.0.1", () => {
  process.stdout.write(`mock-status:${port}\n`);
});
EOF

JOB_ID="$JOB_ID" PORT="$PORT" node "$WORKDIR/mock-central.mjs" >"$WORKDIR/central.log" 2>&1 &
MOCK_PID=$!
JOB_ID="$JOB_ID" PORT="$STATUS_PORT" node "$WORKDIR/mock-status.mjs" >"$WORKDIR/status.log" 2>&1 &
STATUS_PID=$!

sleep 0.4

echo "E2E: dispatch against mock central :$PORT"
DISPATCH_OUT="$WORKDIR/dispatch.out"
set +e
"${ARCLEN_BIN[@]}" ramal dispatch "e2e probe" \
  --base-url "http://127.0.0.1:${PORT}" \
  --job-id "$JOB_ID" \
  --owner e2e >"$DISPATCH_OUT" 2>&1
DISPATCH_RC=$?
set -e
cat "$DISPATCH_OUT"
if [ "$DISPATCH_RC" -ne 0 ]; then
  echo "FAIL: dispatch exit $DISPATCH_RC" >&2
  exit "$DISPATCH_RC"
fi
grep -q "Despacho id: despacho-e2e-001" "$DISPATCH_OUT"
grep -q "Job id: ${JOB_ID}" "$DISPATCH_OUT"

echo "E2E: list against mock status :$STATUS_PORT"
LIST_OUT="$WORKDIR/list.out"
"${ARCLEN_BIN[@]}" ramal list \
  --status-base-url "http://127.0.0.1:${STATUS_PORT}" >"$LIST_OUT" 2>&1
cat "$LIST_OUT"
grep -q "$JOB_ID" "$LIST_OUT"

echo "E2E: status against mock status :$STATUS_PORT"
STATUS_OUT="$WORKDIR/status.out"
"${ARCLEN_BIN[@]}" ramal status "$JOB_ID" \
  --status-base-url "http://127.0.0.1:${STATUS_PORT}" >"$STATUS_OUT" 2>&1
cat "$STATUS_OUT"
grep -q "Job: ${JOB_ID}" "$STATUS_OUT"
grep -q "Status: done" "$STATUS_OUT"

echo "E2E PASS: ramal dispatch/list/status"
