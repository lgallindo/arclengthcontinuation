#!/usr/bin/env python3
"""Shard SESSION_HANDOFF.md into a Markdown-pages database under handoff/.

Architecture (see docs/SESSION_HANDOFF_MARKDOWN_DB_OPTIONS_20260724T142800Z.md,
Section 2, "Option O2"):

- Canonical store: one create-only Markdown file per handoff entry under
  handoff/YYYY/MM/, with the entry's scalar fields as YAML front matter,
  details as a Markdown section, and the worktree snapshot in a fenced block.
- handoff/INDEX.jsonl holds one JSON line per entry for cheap querying.
- handoff/MONOLITH_LAYOUT.json preserves the monolith's non-entry segments
  (header, and any historical anomalies) verbatim, so the byte-exact monolith
  can always be reconstructed from layout + shards.
- SESSION_HANDOFF.md remains as an append-only compatibility artifact
  (dual-written by scripts/log_handoff.sh); `verify` proves both stores agree.

Known monolith anomaly (discovered 2026-07-24 during migration): a full
duplicate of the header block, including a second ENTRIES_BEGIN marker, was
historically appended mid-stream after the 2026-07-07T14:04:23-0300 entry.
This scanner therefore does NOT split on the marker; it recognizes entries
by their grammar-v1 heading (timestamped "## ..." line) and preserves all
non-entry text as raw layout segments.

Front matter values are serialized with json.dumps: every JSON string is a
valid YAML scalar, so shards parse with any YAML reader while the scripts
here stay dependency-free (standard library only).

Losslessness contract: segments(monolith) must re-concatenate to the exact
original bytes, and render(parse(entry)) must equal each entry's original
text. `migrate` refuses to write anything if either check fails, so the
migration is all-or-nothing and repeatable.

Subcommands:
  migrate [--write]   Split all monolith entries into shards (dry-run default).
  verify              Rebuild the monolith from layout + shards, compare bytes.
  shard-last          Shard only the monolith's last entry (used by
                      scripts/log_handoff.sh after each append).
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from dataclasses import dataclass
from pathlib import Path

from handoff_repo_root import handoff_repo_root  # noqa: E402

REPO_ROOT = handoff_repo_root(script_file=__file__, parents=2)
MONOLITH = REPO_ROOT / "SESSION_HANDOFF.md"
SHARD_ROOT = REPO_ROOT / "handoff"
INDEX = SHARD_ROOT / "INDEX.jsonl"
LAYOUT = SHARD_ROOT / "MONOLITH_LAYOUT.json"

SCALAR_KEYS = [
    "summary",
    "signed_by",
    "actor",
    "computer",
    "environment",
    "cwd",
    "repo_root",
    "git_branch",
    "git_head",
]

HEADING_RE = re.compile(
    r"^## (?P<timestamp>\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:[+-]\d{4}|Z)) "
    r"\| (?P<event>[A-Za-z0-9][A-Za-z0-9_.-]*) \| (?P<host>.+)$"
)

STATUS_HEADER = "- worktree_status_before_entry:"
DETAILS_HEADER = "- details:"


@dataclass
class Entry:
    timestamp: str
    event_type: str
    host: str
    scalars: dict[str, str]
    details: list[str] | None
    status_lines: list[str]
    leading_blanks: int = 0

    def render(self) -> str:
        """Reproduce the exact monolith text of this entry (grammar v1).

        Inter-entry blank lines belong to the FOLLOWING entry (the logger
        emits a leading newline per append), so appends are self-contained.
        """
        out = [""] * self.leading_blanks
        out += [f"## {self.timestamp} | {self.event_type} | {self.host}", ""]
        for key in SCALAR_KEYS:
            # The logger always emits "- key: value" with the separator space,
            # even for empty values (e.g. detached-HEAD git_branch).
            out.append(f"- {key}: {self.scalars[key]}")
        if self.details is not None:
            out.append(DETAILS_HEADER)
            out.extend(f"  - {d}" for d in self.details)
        out.append(STATUS_HEADER)
        out.extend(self.status_lines)
        return "\n".join(out) + "\n"

    def shard_filename(self) -> str:
        ts_compact = self.timestamp.replace(":", "").replace("-", "", 2)
        return f"{ts_compact}_{self.event_type}.md"

    def shard_relpath(self) -> Path:
        year, month = self.timestamp[:4], self.timestamp[5:7]
        return Path(year) / month / self.shard_filename()

    def to_shard_markdown(self) -> str:
        fm = ["---"]
        fm.append(f"timestamp: {json.dumps(self.timestamp)}")
        fm.append(f"event_type: {json.dumps(self.event_type)}")
        fm.append(f"host: {json.dumps(self.host)}")
        for key in SCALAR_KEYS:
            fm.append(f"{key}: {json.dumps(self.scalars[key])}")
        # leading_blanks preserves byte-exact monolith regeneration.
        fm.append(f"leading_blanks: {self.leading_blanks}")
        fm.append("---")
        body = ["", f"# {self.event_type}: {self.scalars['summary']}", ""]
        if self.details is not None:
            body.append("## Details")
            body.append("")
            body.extend(f"- {json.dumps(d)}" for d in self.details)
            body.append("")
        body.append("## Worktree Status Before Entry")
        body.append("")
        body.append("```text")
        body.extend(self.status_lines)
        body.append("```")
        return "\n".join(fm + body) + "\n"

    def index_line(self, relpath: Path) -> str:
        return json.dumps(
            {
                "timestamp": self.timestamp,
                "event_type": self.event_type,
                "host": self.host,
                "summary": self.scalars["summary"],
                "path": str(Path("handoff") / relpath),
            },
            ensure_ascii=False,
        )


def entry_from_shard(text: str) -> Entry:
    """Parse a shard file back into an Entry (inverse of to_shard_markdown).

    Tolerates migration shards that omit worktree fences or some scalars.
    """
    lines = text.split("\n")
    if not lines or lines[0] != "---":
        raise ValueError("shard missing front matter")
    fm_end = lines.index("---", 1)
    meta: dict[str, object] = {}
    for line in lines[1:fm_end]:
        if not line.strip() or ": " not in line:
            continue
        key, _, value = line.partition(": ")
        if key == "leading_blanks":
            meta[key] = int(value)
            continue
        try:
            meta[key] = json.loads(value)
        except json.JSONDecodeError:
            meta[key] = value.strip().strip('"')
    body = lines[fm_end + 1 :]
    details: list[str] | None = None
    if "## Details" in body:
        details = []
        i = body.index("## Details") + 2
        while i < len(body) and body[i].startswith("-"):
            raw = body[i][2:]
            try:
                details.append(json.loads(raw))
            except json.JSONDecodeError:
                details.append(raw)
            i += 1
    if "```text" in body:
        fence_start = body.index("```text") + 1
        fence_end = len(body) - 1 - body[::-1].index("```")
        status_lines = body[fence_start:fence_end]
    else:
        status_lines = ["    (no worktree snapshot in shard)"]
    scalars = {k: str(meta[k]) if k in meta else "" for k in SCALAR_KEYS}
    if not scalars.get("summary"):
        scalars["summary"] = str(meta.get("summary", "(no summary)"))
    return Entry(
        timestamp=str(meta.get("timestamp", "1970-01-01T00:00:00+0000")),
        event_type=str(meta.get("event_type", "milestone")),
        host=str(meta.get("host", "unknown-host")),
        scalars=scalars,
        details=details,
        status_lines=status_lines,
        leading_blanks=int(meta.get("leading_blanks", 1)),  # type: ignore[arg-type]
    )


def parse_entry_lines(
    lines: list[str], start: int, leading_blanks: int
) -> tuple[Entry, int]:
    """Parse one entry starting at lines[start]; return (entry, next_index)."""
    m = HEADING_RE.match(lines[start])
    assert m, "caller guarantees a heading line"
    i = start + 1
    if lines[i] != "":
        raise ValueError(f"missing blank after heading: {lines[start]!r}")
    i += 1
    scalars: dict[str, str] = {}
    for key in SCALAR_KEYS:
        line = lines[i]
        prefix = f"- {key}: "
        if not line.startswith(prefix):
            raise ValueError(f"expected field {key!r}, got: {line!r}")
        scalars[key] = line[len(prefix):]
        i += 1
    details: list[str] | None = None
    if lines[i] == DETAILS_HEADER:
        details = []
        i += 1
        while i < len(lines) and lines[i].startswith("  - "):
            details.append(lines[i][4:])
            i += 1
    if lines[i] != STATUS_HEADER:
        raise ValueError(f"expected status header, got: {lines[i]!r}")
    i += 1
    status_lines: list[str] = []
    while i < len(lines) and lines[i] != "" and lines[i].startswith("    "):
        status_lines.append(lines[i])
        i += 1
    entry = Entry(
        timestamp=m.group("timestamp"),
        event_type=m.group("event"),
        host=m.group("host"),
        scalars=scalars,
        details=details,
        status_lines=status_lines,
        leading_blanks=leading_blanks,
    )
    return entry, i


@dataclass
class Segments:
    """Alternating raw text and entry runs, concatenating to the monolith."""

    items: list[tuple[str, object]]  # ("raw", str) or ("entry", Entry)

    def entries(self) -> list[Entry]:
        return [obj for kind, obj in self.items if kind == "entry"]  # type: ignore[misc]

    def reassemble(self) -> str:
        parts: list[str] = []
        for kind, obj in self.items:
            parts.append(obj if kind == "raw" else obj.render())  # type: ignore[arg-type]
        return "".join(parts)


def scan_monolith(text: str) -> Segments:
    """Split the monolith into raw segments and losslessly-parsed entries."""
    # split("\n") on a trailing-newline file yields a final "" sentinel.
    had_final_newline = text.endswith("\n")
    lines = text.split("\n")
    if had_final_newline:
        lines.pop()
    items: list[tuple[str, object]] = []
    raw_buf: list[str] = []
    errors: list[str] = []
    i = 0
    while i < len(lines):
        if HEADING_RE.match(lines[i]):
            leading_blanks = 0
            while raw_buf and raw_buf[-1] == "":
                raw_buf.pop()
                leading_blanks += 1
            if raw_buf:
                items.append(("raw", "\n".join(raw_buf) + "\n"))
                raw_buf = []
            start = i
            try:
                entry, i = parse_entry_lines(lines, i, leading_blanks)
            except ValueError as exc:
                errors.append(f"line {start + 1}: {exc}")
                raw_buf.extend([""] * leading_blanks)
                raw_buf.append(lines[i])
                i += 1
                continue
            original = "\n" * leading_blanks + "\n".join(lines[start:i]) + "\n"
            if entry.render() != original:
                errors.append(
                    f"line {start + 1} ({entry.timestamp} {entry.event_type}): "
                    "roundtrip mismatch"
                )
            items.append(("entry", entry))
        else:
            raw_buf.append(lines[i])
            i += 1
    if raw_buf:
        tail = "\n".join(raw_buf)
        items.append(("raw", tail + ("\n" if had_final_newline else "")))
    segments = Segments(items)
    if segments.reassemble() != text:
        errors.append("full-file reassembly mismatch")
    if errors:
        for e in errors:
            print(f"ERROR: {e}", file=sys.stderr)
        raise SystemExit(f"{len(errors)} lossless-parsing failures; aborting")
    return segments


def load_segments() -> Segments:
    return scan_monolith(MONOLITH.read_text(encoding="utf-8"))


def unique_relpath(entry: Entry, taken: set[Path]) -> Path:
    rel = entry.shard_relpath()
    n = 2
    while rel in taken:
        rel = entry.shard_relpath()
        rel = rel.with_name(rel.stem + f"_{n}" + rel.suffix)
        n += 1
    taken.add(rel)
    return rel


def layout_records(segments: Segments) -> list[dict[str, object]]:
    records: list[dict[str, object]] = []
    entry_run = 0
    for kind, obj in segments.items:
        if kind == "entry":
            entry_run += 1
            continue
        if entry_run:
            records.append({"type": "entries", "count": entry_run})
            entry_run = 0
        records.append({"type": "raw", "text": obj})
    if entry_run:
        records.append({"type": "entries", "count": entry_run})
    return records


def cmd_migrate(write: bool) -> None:
    segments = load_segments()
    entries = segments.entries()
    taken: set[Path] = set()
    plans = [(unique_relpath(e, taken), e) for e in entries]
    for rel, entry in plans:
        if entry_from_shard(entry.to_shard_markdown()).render() != entry.render():
            raise SystemExit(f"shard roundtrip failed for {rel}; aborting")
    raw_count = len(segments.items) - len(entries)
    print(
        f"Parsed {len(entries)} entries losslessly "
        f"({raw_count} raw layout segments); shard roundtrip verified."
    )
    if not write:
        print("Dry run (pass --write to create shards). First/last shards:")
        print(f"  {plans[0][0]}\n  {plans[-1][0]}")
        return
    for rel, entry in plans:
        path = SHARD_ROOT / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        if path.exists():
            raise SystemExit(f"refusing to overwrite existing shard: {path}")
        path.write_text(entry.to_shard_markdown(), encoding="utf-8")
    with INDEX.open("a", encoding="utf-8") as fh:
        for rel, entry in plans:
            fh.write(entry.index_line(rel) + "\n")
    LAYOUT.write_text(
        json.dumps(layout_records(segments), ensure_ascii=False, indent=1) + "\n",
        encoding="utf-8",
    )
    print(f"Wrote {len(plans)} shards under {SHARD_ROOT}, INDEX.jsonl, and layout.")


STUB_MARKER = "<!-- SESSION_HANDOFF_STUB_MODE -->"


def cmd_verify() -> None:
    index_records = [
        json.loads(line)
        for line in INDEX.read_text(encoding="utf-8").splitlines()
        if line.strip()
    ]
    missing = [
        str(r["path"])
        for r in index_records
        if not (REPO_ROOT / str(r["path"])).is_file()
    ]
    if missing:
        raise SystemExit(f"MISSING shards ({len(missing)}): {missing[:5]}")

    # Parseability check (canonical store).
    for r in index_records:
        entry_from_shard((REPO_ROOT / str(r["path"])).read_text(encoding="utf-8"))

    monolith_text = MONOLITH.read_text(encoding="utf-8") if MONOLITH.is_file() else ""
    if STUB_MARKER in monolith_text:
        print(
            f"OK: stub mode — {len(index_records)} shards parse; "
            f"monolith stub {len(monolith_text)} chars "
            f"(byte-identity with full history not required)."
        )
        return

    if not LAYOUT.is_file():
        raise SystemExit(
            "legacy monolith without STUB_MARKER and missing "
            f"{LAYOUT}; run migrate or compact_handoff_monolith.py"
        )
    records = json.loads(LAYOUT.read_text(encoding="utf-8"))
    shard_entries = [
        entry_from_shard((REPO_ROOT / str(r["path"])).read_text(encoding="utf-8"))
        for r in index_records
    ]
    parts: list[str] = []
    cursor = 0
    for record in records:
        if record["type"] == "raw":
            parts.append(str(record["text"]))
        else:
            count = int(record["count"])
            parts.extend(e.render() for e in shard_entries[cursor : cursor + count])
            cursor += count
    known = "".join(parts)
    if cursor != len(shard_entries):
        known += "".join(e.render() for e in shard_entries[cursor:])
    if known != monolith_text:
        raise SystemExit(
            "MISMATCH: monolith differs from layout+shards reconstruction "
            f"(reconstructed {len(known)} chars, monolith {len(monolith_text)}). "
            "If intentional, run: python3 scripts/compact_handoff_monolith.py"
        )
    print(
        f"OK: monolith ({len(monolith_text)} chars) is byte-identical to "
        f"layout + {len(shard_entries)} shards."
    )


def cmd_shard_last() -> None:
    """Shard the newest monolith entry if it is not already in INDEX.

    Compatible with stub mode (monolith entry count << index size).
    Prefer scripts/write_handoff_entry.py for new writes.
    """
    segments = load_segments()
    entries = segments.entries()
    if not entries:
        raise SystemExit("no entries found in monolith")
    entry = entries[-1]
    taken = {
        Path(str(json.loads(line)["path"])).relative_to("handoff")
        for line in INDEX.read_text(encoding="utf-8").splitlines()
        if line.strip()
    }
    # Skip if an identical timestamp+event is already indexed.
    already = any(
        json.loads(line).get("timestamp") == entry.timestamp
        and json.loads(line).get("event_type") == entry.event_type
        for line in INDEX.read_text(encoding="utf-8").splitlines()
        if line.strip()
    )
    if already:
        print(
            f"OK: last monolith entry {entry.timestamp} | {entry.event_type} "
            "already indexed; nothing to shard"
        )
        return
    rel = unique_relpath(entry, taken)
    path = SHARD_ROOT / rel
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.exists():
        raise SystemExit(f"refusing to overwrite existing shard: {path}")
    path.write_text(entry.to_shard_markdown(), encoding="utf-8")
    with INDEX.open("a", encoding="utf-8") as fh:
        fh.write(entry.index_line(rel) + "\n")
    print(f"Sharded last entry -> {path.relative_to(REPO_ROOT)}")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="cmd", required=True)
    p_migrate = sub.add_parser("migrate", help="split monolith into shards")
    p_migrate.add_argument("--write", action="store_true")
    sub.add_parser("verify", help="check monolith/shards/layout agreement")
    sub.add_parser("shard-last", help="shard the monolith's last entry")
    args = parser.parse_args()
    if args.cmd == "migrate":
        cmd_migrate(args.write)
    elif args.cmd == "verify":
        cmd_verify()
    elif args.cmd == "shard-last":
        cmd_shard_last()


if __name__ == "__main__":
    main()
