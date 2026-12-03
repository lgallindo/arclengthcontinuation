#!/usr/bin/env python3
"""Compact SESSION_HANDOFF.md into a token-capped stub; shards remain canonical.

Marks the file with <!-- SESSION_HANDOFF_STUB_MODE -->. History lives in handoff/.
"""

from __future__ import annotations

import argparse
import json
import shutil
import sys
from datetime import datetime, timezone
from pathlib import Path

from handoff_repo_root import handoff_repo_root  # noqa: E402

ROOT = handoff_repo_root(script_file=__file__, parents=2)
sys.path.insert(0, str(ROOT / "scripts"))
from lib.token_budget import DEFAULT_TOKEN_BUDGET, estimate_tokens  # noqa: E402
import handoff_shards as hs  # noqa: E402

MONOLITH = ROOT / "SESSION_HANDOFF.md"
INDEX = ROOT / "handoff" / "INDEX.jsonl"
STUB_MARKER = "<!-- SESSION_HANDOFF_STUB_MODE -->"
ENTRIES_BEGIN = "<!-- SESSION_HANDOFF_ENTRIES_BEGIN -->"


def slim_header() -> str:
    return f"""# Session Handoff

Append-only operational log for `00_lgms_dossier` (**agent-facing stub**).

{STUB_MARKER}

## Canonical store

Full history is the create-only Markdown pages database under `handoff/`
(indexed by `handoff/INDEX.jsonl`). Do not treat this stub as complete history.

Write new entries with:

```sh
scripts/log_handoff.sh EVENT_TYPE "Summary" "Detail" ...
```

Grammar: `schemas/session_handoff.lark`  
Validator: `scripts/validate_session_handoff.py`  
Shard tools: `scripts/handoff_shards.py`  
Audit: `scripts/audit_governance_triad.py`

## Stub policy

This file is regenerated to stay within an ~{DEFAULT_TOKEN_BUDGET}-token
agent-context budget. It keeps a short recent window only. Compaction:

```sh
python3 scripts/compact_handoff_monolith.py
```

{ENTRIES_BEGIN}

"""


def load_index() -> list[dict]:
    if not INDEX.is_file():
        raise SystemExit(f"missing {INDEX}")
    return [
        json.loads(line)
        for line in INDEX.read_text(encoding="utf-8").splitlines()
        if line.strip()
    ]


def render_recent_from_shards(records: list[dict], budget: int) -> tuple[str, int]:
    """Keep the newest entries that fit under budget (chronological in file)."""
    header = slim_header()
    newest_first: list[str] = []
    for rec in reversed(records):
        path = ROOT / str(rec["path"])
        try:
            entry = hs.entry_from_shard(path.read_text(encoding="utf-8"))
            entry.status_lines = ["    (truncated in stub; see shard)"]
            block = entry.render()
        except (ValueError, KeyError, json.JSONDecodeError) as exc:
            # Migration / foreign shards: keep a short INDEX-based stub line.
            block = (
                f"\n## {rec.get('timestamp', '?')} | "
                f"{rec.get('event_type', 'milestone')} | stub\n\n"
                f"- summary: {rec.get('summary', path.name)}\n"
                f"- path: {rec.get('path', path)}\n"
                f"- note: shard stub render fallback ({exc})\n"
            )
        trial = [block] + newest_first
        text = header + "".join(reversed(trial))
        if estimate_tokens(text) <= budget:
            newest_first = trial
            continue
        if not newest_first:
            # Single entry alone exceeds budget — keep it anyway.
            newest_first = [block]
        break
    chosen = list(reversed(newest_first))
    text = header + "".join(chosen)
    return text, len(chosen)


def archive_monolith() -> Path | None:
    if not MONOLITH.is_file():
        return None
    text = MONOLITH.read_text(encoding="utf-8")
    if STUB_MARKER in text:
        return None
    art = ROOT / "docs" / "artifacts"
    art.mkdir(parents=True, exist_ok=True)
    ts = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    dest = art / f"{ts}_SESSION_HANDOFF_pre-compact.md"
    shutil.copy2(MONOLITH, dest)
    return dest


def compact(budget: int, dry_run: bool = False) -> dict:
    records = load_index()
    archive = None if dry_run else archive_monolith()
    text, n = render_recent_from_shards(records, budget)
    tokens = estimate_tokens(text)
    info = {
        "archive": str(archive.relative_to(ROOT)) if archive else None,
        "entries_in_stub": n,
        "tokens": tokens,
        "budget": budget,
        "bytes": len(text.encode("utf-8")),
    }
    if dry_run:
        print(json.dumps(info, indent=2))
        return info
    MONOLITH.write_text(text, encoding="utf-8", newline="\n")
    print(
        f"Wrote stub {MONOLITH} ({info['bytes']} bytes, ~{tokens} tokens, "
        f"{n} recent entries; archive={info['archive']})"
    )
    return info


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--budget", type=int, default=DEFAULT_TOKEN_BUDGET)
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()
    info = compact(args.budget, dry_run=args.dry_run)
    if info["tokens"] > args.budget * 1.25:
        print(
            f"WARNING: stub still ~{info['tokens']} tokens "
            f"(budget {args.budget}); entries may be oversized",
            file=sys.stderr,
        )
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
