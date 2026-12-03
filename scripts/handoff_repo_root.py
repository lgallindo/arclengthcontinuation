"""Resolve the consuming repository root for handoff kit scripts.

Symlink-safe: Path.resolve() follows links into bureaucracy and would make
every consumer write bureaucracy's handoff/. Prefer, in order:

1. HANDOFF_REPO_ROOT
2. git rev-parse --show-toplevel from CWD
3. Path(__file__).absolute().parents[N] without resolving symlinks
"""

from __future__ import annotations

import os
import subprocess
from pathlib import Path


def handoff_repo_root(*, script_file: str | Path, parents: int = 2) -> Path:
    """Return repo root. ``parents`` is how many times to climb from the script
    file (default 2: ``scripts/foo.py`` → repo). Matches ``Path.parents[1]``.
    """
    env = os.environ.get("HANDOFF_REPO_ROOT", "").strip()
    if env:
        return Path(env).expanduser().absolute()

    # absolute() does not resolve symlinks (unlike resolve()) — required so a
    # symlink under <consumer>/scripts/ binds to <consumer>, not bureaucracy.
    p = Path(script_file).absolute()
    for _ in range(parents):
        p = p.parent
    if (p / "SESSION_HANDOFF.md").exists() or (p / "handoff").is_dir() or (
        p / ".git"
    ).exists():
        return p

    try:
        out = subprocess.check_output(
            ["git", "rev-parse", "--show-toplevel"],
            stderr=subprocess.DEVNULL,
            text=True,
        ).strip()
        if out:
            return Path(out)
    except (subprocess.CalledProcessError, FileNotFoundError, OSError):
        pass

    return p
