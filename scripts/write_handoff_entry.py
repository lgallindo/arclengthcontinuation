#!/usr/bin/env python3
"""Create a handoff shard + INDEX row, then refresh the SESSION_HANDOFF.md stub.

Replaces shell-append dual-write as the primary write path (Phase A).
"""

from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
from pathlib import Path

from handoff_repo_root import handoff_repo_root  # noqa: E402

ROOT = handoff_repo_root(script_file=__file__, parents=2)
sys.path.insert(0, str(ROOT / "scripts"))
import handoff_shards as hs  # noqa: E402
from compact_handoff_monolith import compact  # noqa: E402
from lib.token_budget import DEFAULT_TOKEN_BUDGET  # noqa: E402

INDEX = ROOT / "handoff" / "INDEX.jsonl"


def _run(cmd: list[str], cwd: Path | None = None, timeout: float | None = 15.0) -> str:
    try:
        out = subprocess.check_output(
            cmd,
            cwd=cwd,
            stderr=subprocess.DEVNULL,
            timeout=timeout,
        )
        return out.decode("utf-8", errors="replace").rstrip()
    except (subprocess.CalledProcessError, FileNotFoundError, subprocess.TimeoutExpired):
        return ""


def build_entry(event_type: str, summary: str, details: list[str]) -> hs.Entry:
    import socket
    import time

    # Match log_handoff.sh timestamp style: local TZ offset without colon.
    timestamp = time.strftime("%Y-%m-%dT%H:%M:%S%z")
    host = socket.gethostname() or "unknown-host"
    os_line = _run(["uname", "-a"]) or "unknown-os"
    head = _run(["git", "-C", str(ROOT), "rev-parse", "--short", "HEAD"]) or "no-head"
    branch = _run(["git", "-C", str(ROOT), "branch", "--show-current"]) or "no-branch"
    # Large working trees (e.g. datahub) can stall on status --short; bound it.
    status_timeout = float(os.environ.get("HANDOFF_GIT_STATUS_TIMEOUT", "8"))
    status_raw = _run(
        ["git", "-C", str(ROOT), "status", "--short"],
        timeout=status_timeout,
    )
    if status_raw:
        status_lines = [f"    {ln}" for ln in status_raw.splitlines()[:80]]
        if len(status_raw.splitlines()) > 80:
            status_lines.append("    … (truncated)")
    elif status_timeout > 0:
        # Empty can mean clean OR timed out / failed — distinguish via env note
        status_lines = ["    (git status omitted or empty)"]
    else:
        status_lines = ["    clean"]
    actor = os.environ.get("DOSSIER_ACTOR", "Codex GPT-5 coding agent")
    signature = os.environ.get("DOSSIER_SIGNATURE", "Codex GPT-5 coding agent")
    scalars = {
        "summary": summary,
        "signed_by": signature,
        "actor": actor,
        "computer": host,
        "environment": os_line,
        "cwd": str(Path.cwd()),
        "repo_root": str(ROOT),
        "git_branch": branch,
        "git_head": head,
    }
    return hs.Entry(
        timestamp=timestamp,
        event_type=event_type,
        host=host,
        scalars=scalars,
        details=details or None,
        status_lines=status_lines,
        leading_blanks=1,
    )


def write_entry(event_type: str, summary: str, details: list[str], budget: int) -> Path:
    INDEX.parent.mkdir(parents=True, exist_ok=True)
    if not INDEX.is_file():
        INDEX.write_text("", encoding="utf-8")
    taken = {
        Path(str(json.loads(line)["path"])).relative_to("handoff")
        for line in INDEX.read_text(encoding="utf-8").splitlines()
        if line.strip()
    }
    entry = build_entry(event_type, summary, details)
    rel = hs.unique_relpath(entry, taken)
    path = hs.SHARD_ROOT / rel
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.exists():
        raise SystemExit(f"refusing to overwrite existing shard: {path}")
    path.write_text(entry.to_shard_markdown(), encoding="utf-8")
    with INDEX.open("a", encoding="utf-8") as fh:
        fh.write(entry.index_line(rel) + "\n")
    compact(budget=budget, dry_run=False)
    return path


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("event_type")
    parser.add_argument("summary")
    parser.add_argument("details", nargs="*")
    parser.add_argument("--budget", type=int, default=DEFAULT_TOKEN_BUDGET)
    args = parser.parse_args()
    path = write_entry(args.event_type, args.summary, args.details, args.budget)
    print(f"Wrote shard {path.relative_to(ROOT)} and refreshed SESSION_HANDOFF.md stub")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
