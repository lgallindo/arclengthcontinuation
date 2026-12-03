#!/bin/sh

set -eu

if [ "$#" -lt 2 ]; then
  cat >&2 <<'EOF'
Usage:
  scripts/log_handoff.sh EVENT_TYPE SUMMARY [DETAIL ...]

Examples:
  scripts/log_handoff.sh analysis "Reviewed storage topology" "Decision: local repo is authoritative"
  scripts/log_handoff.sh mirror "Mirrored to Google Drive" "Path: /path/to/mirror"

Since 2026-07-30: writes a create-only shard under handoff/ and refreshes a
token-capped SESSION_HANDOFF.md stub (canonical store = handoff/).
EOF
  exit 64
fi

event_type="$1"
summary="$2"
shift 2

if repo_root="$(git -C "$(dirname "$0")/.." rev-parse --show-toplevel 2>/dev/null)"; then
  :
else
  repo_root="$(cd "$(dirname "$0")/.." && pwd)"
fi

export DOSSIER_ACTOR="${DOSSIER_ACTOR:-Cursor Composer coding agent}"
export DOSSIER_SIGNATURE="${DOSSIER_SIGNATURE:-Cursor Composer coding agent}"

exec python3 "$repo_root/scripts/write_handoff_entry.py" "$event_type" "$summary" "$@"
