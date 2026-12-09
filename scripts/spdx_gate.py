#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Deterministic SPDX / LFS-pointer gate for ArclengthContinuation.

Scans *tracked* files only (`git ls-files`) so inventory order and exit
codes are reproducible for a given tip. Modes:

  inventory  Print stable JSON (stdout) with per-license counts and paths.
  check      Enforce MUST-have SPDX globs + reject Git LFS pointer blobs.

Exit codes:
  0  pass / inventory ok
  1  policy failure
  2  usage / environment error
"""
from __future__ import annotations

import argparse
import fnmatch
import json
import os
import re
import subprocess
import sys
from collections import defaultdict
from pathlib import Path
from typing import Iterable

SPDX_RE = re.compile(
    r"SPDX-License-Identifier:\s*([A-Za-z0-9.+-]+(?:\s+OR\s+[A-Za-z0-9.+-]+)*)",
    re.IGNORECASE,
)
LFS_POINTER_RE = re.compile(
    rb"^version https://git-lfs\.github\.com/spec/v1\n",
)

# Source-like suffixes considered for SPDX inventory / must-have rules.
TEXT_SUFFIXES = {
    ".ts",
    ".tsx",
    ".js",
    ".jsx",
    ".mjs",
    ".cjs",
    ".py",
    ".rs",
    ".go",
    ".java",
    ".kt",
    ".kts",
    ".c",
    ".h",
    ".cpp",
    ".hpp",
    ".cs",
    ".swift",
    ".rb",
    ".php",
    ".sh",
    ".bash",
    ".zsh",
    ".ps1",
    ".css",
    ".scss",
    ".html",
    ".vue",
    ".svelte",
    ".md",
    ".yml",
    ".yaml",
    ".toml",
    ".json",
    ".sql",
}

SKIP_DIR_PREFIXES = (
    "node_modules/",
    "gui/node_modules/",
    "extensions/cli/node_modules/",
    "extensions/vscode/node_modules/",
    "binary/",
    ".gradle-home/",
    "sync/",
    "media/",
    "docs/images/",
)

# New Arclength orchestration slice — must carry GPL identifier.
MUST_HAVE_GLOBS = (
    "extensions/cli/src/commands/ramal*.ts",
    "extensions/cli/src/commands/orca*.ts",
    "extensions/cli/src/commands/orch*.ts",
    "extensions/cli/src/util/ramal*.ts",
    "extensions/cli/src/orch/**/*.ts",
    "extensions/cli/e2e/ramal*.sh",
    "scripts/spdx_gate.py",
)

ALLOWED_IDENTIFIERS = frozenset(
    {
        "Apache-2.0",
        "GPL-3.0-or-later",
        "GPL-3.0-only",
        "MIT",
        "BSD-2-Clause",
        "BSD-3-Clause",
        "CC0-1.0",
        "ISC",
        "Unlicense",
    }
)


def repo_root() -> Path:
    out = subprocess.check_output(
        ["git", "rev-parse", "--show-toplevel"],
        text=True,
    ).strip()
    return Path(out)


def git_ls_files(root: Path) -> list[str]:
    out = subprocess.check_output(
        ["git", "ls-files", "-z"],
        cwd=root,
    )
    paths = [p for p in out.decode("utf-8", errors="replace").split("\0") if p]
    return sorted(paths)


def should_skip(path: str) -> bool:
    if path.startswith(SKIP_DIR_PREFIXES):
        return True
    base = os.path.basename(path)
    if base in {".DS_Store", "package-lock.json", "yarn.lock", "pnpm-lock.yaml"}:
        return True
    return False


def is_text_candidate(path: str) -> bool:
    suffix = Path(path).suffix.lower()
    if suffix in TEXT_SUFFIXES:
        return True
    # Extensionless scripts sometimes appear; include shebang-bearing names later.
    return False


def matches_any(path: str, globs: Iterable[str]) -> bool:
    for g in globs:
        if fnmatch.fnmatch(path, g):
            return True
    return False


def read_head(root: Path, path: str, nbytes: int = 4096) -> bytes:
    full = root / path
    with full.open("rb") as fh:
        return fh.read(nbytes)


def extract_spdx(sample: bytes) -> str | None:
    try:
        text = sample.decode("utf-8", errors="replace")
    except Exception:
        return None
    # Prefer first 40 lines (headers live at top).
    head = "\n".join(text.splitlines()[:40])
    m = SPDX_RE.search(head)
    if not m:
        return None
    return m.group(1).strip()


def is_lfs_pointer(sample: bytes) -> bool:
    return bool(LFS_POINTER_RE.match(sample))


def build_inventory(root: Path) -> dict:
    paths = git_ls_files(root)
    by_license: dict[str, list[str]] = defaultdict(list)
    missing: list[str] = []
    skipped: list[str] = []
    lfs_pointers: list[str] = []
    unknown_id: list[str] = []

    for path in paths:
        if should_skip(path):
            skipped.append(path)
            continue
        full = root / path
        if not full.is_file():
            skipped.append(path)
            continue
        try:
            sample = read_head(root, path, 8192)
        except OSError:
            skipped.append(path)
            continue
        if is_lfs_pointer(sample):
            lfs_pointers.append(path)
            continue
        if not is_text_candidate(path):
            skipped.append(path)
            continue
        ident = extract_spdx(sample)
        if not ident:
            missing.append(path)
            continue
        # Normalize compound expressions for allow-list check (OR forms).
        parts = [p.strip() for p in re.split(r"\s+OR\s+", ident, flags=re.I)]
        if not all(p in ALLOWED_IDENTIFIERS for p in parts):
            unknown_id.append(f"{path}:{ident}")
        by_license[ident].append(path)

    # Deterministic: sort every list
    by_license_sorted = {k: sorted(v) for k, v in sorted(by_license.items())}
    return {
        "schema": "arclength.spdx_gate.v1",
        "root": str(root),
        "counts": {
            "tracked": len(paths),
            "with_spdx": sum(len(v) for v in by_license_sorted.values()),
            "missing_spdx_text": len(missing),
            "lfs_pointers": len(lfs_pointers),
            "unknown_identifier": len(unknown_id),
            "skipped": len(skipped),
        },
        "by_license": by_license_sorted,
        "missing_spdx_text": sorted(missing),
        "lfs_pointers": sorted(lfs_pointers),
        "unknown_identifier": sorted(unknown_id),
        "must_have_globs": list(MUST_HAVE_GLOBS),
        "allowed_identifiers": sorted(ALLOWED_IDENTIFIERS),
    }


def check_must_have(root: Path, inventory: dict) -> list[str]:
    failures: list[str] = []
    missing_set = set(inventory["missing_spdx_text"])
    with_spdx: set[str] = set()
    for paths in inventory["by_license"].values():
        with_spdx.update(paths)

    tracked = git_ls_files(root)
    for path in tracked:
        if not matches_any(path, MUST_HAVE_GLOBS):
            continue
        if path in missing_set or path not in with_spdx:
            # Confirm file exists and is text
            if (root / path).is_file() and is_text_candidate(path):
                failures.append(f"missing_required_spdx:{path}")
    return sorted(failures)


def cmd_inventory(root: Path, out_path: Path | None) -> int:
    inv = build_inventory(root)
    payload = json.dumps(inv, indent=2, sort_keys=True) + "\n"
    sys.stdout.write(payload)
    if out_path:
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(payload, encoding="utf-8")
    return 0


def cmd_check(root: Path, baseline: Path | None, write_baseline: Path | None) -> int:
    inv = build_inventory(root)
    failures: list[str] = []

    for path in inv["lfs_pointers"]:
        failures.append(f"lfs_pointer:{path}")

    failures.extend(check_must_have(root, inv))

    for row in inv["unknown_identifier"]:
        failures.append(f"unknown_identifier:{row}")

    if baseline and baseline.is_file():
        base = json.loads(baseline.read_text(encoding="utf-8"))
        base_missing = int(base.get("counts", {}).get("missing_spdx_text", 0))
        cur_missing = int(inv["counts"]["missing_spdx_text"])
        if cur_missing > base_missing:
            failures.append(
                f"missing_spdx_regression:{cur_missing}>{base_missing}",
            )

    result = {
        "schema": "arclength.spdx_gate.check.v1",
        "ok": not failures,
        "failures": sorted(failures),
        "counts": inv["counts"],
    }
    sys.stdout.write(json.dumps(result, indent=2, sort_keys=True) + "\n")

    if write_baseline:
        # Store only stable summary fields for regression compare.
        summary = {
            "schema": "arclength.spdx_gate.baseline.v1",
            "counts": {
                "missing_spdx_text": inv["counts"]["missing_spdx_text"],
                "with_spdx": inv["counts"]["with_spdx"],
                "lfs_pointers": inv["counts"]["lfs_pointers"],
            },
        }
        write_baseline.parent.mkdir(parents=True, exist_ok=True)
        write_baseline.write_text(
            json.dumps(summary, indent=2, sort_keys=True) + "\n",
            encoding="utf-8",
        )

    return 0 if not failures else 1


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "mode",
        choices=("inventory", "check"),
        help="inventory = JSON census; check = enforce gate",
    )
    parser.add_argument(
        "--root",
        type=Path,
        default=None,
        help="Repo root (default: git rev-parse)",
    )
    parser.add_argument(
        "--out",
        type=Path,
        default=None,
        help="Also write inventory JSON to this path",
    )
    parser.add_argument(
        "--baseline",
        type=Path,
        default=None,
        help="Baseline JSON; check fails if missing_spdx_text increases",
    )
    parser.add_argument(
        "--write-baseline",
        type=Path,
        default=None,
        help="After check, write counts summary for future --baseline",
    )
    args = parser.parse_args(argv)

    try:
        root = (args.root or repo_root()).resolve()
    except subprocess.CalledProcessError as exc:
        print(f"spdx_gate: cannot resolve git root: {exc}", file=sys.stderr)
        return 2

    if args.mode == "inventory":
        return cmd_inventory(root, args.out)
    return cmd_check(root, args.baseline, args.write_baseline)


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
