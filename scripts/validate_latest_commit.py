#!/usr/bin/env python3
"""Valida LATEST_COMMIT contra .commit/presets.yaml (COMMIT-AUTH-001)."""
from __future__ import annotations

import re
import sys
from pathlib import Path

try:
    import yaml
except ImportError as exc:  # pragma: no cover
    raise SystemExit("PyYAML necessário") from exc


def main(argv: list[str]) -> int:
    if len(argv) != 3:
        print("uso: validate_latest_commit.py <repo_root> <LATEST_COMMIT>", file=sys.stderr)
        return 2
    root = Path(argv[1])
    latest = Path(argv[2])
    presets = yaml.safe_load((root / ".commit" / "presets.yaml").read_text())
    message = latest.read_text()
    subject, _, body = message.partition("\n")
    match = re.fullmatch(r"([a-z]+)\(([a-z0-9-]+)\)!?: (.+)", subject)
    types = presets.get("types") or {}
    scopes = presets.get("scopes") or {}
    if isinstance(types, list):
        types = {t: t for t in types}
    if isinstance(scopes, list):
        scopes = {s: s for s in scopes}
    if not match or match[1] not in types or match[2] not in scopes:
        print("Tipo ou escopo fora do preset canônico", file=sys.stderr)
        return 2
    if len(subject) > presets.get("subject_max_chars", 72) or subject.endswith("."):
        print("Assunto excede o limite ou contém ponto final", file=sys.stderr)
        return 2
    if len(body.strip()) < 80 or not all(
        re.search(p, body, re.I)
        for p in (r"motiva[çc][ãa]o\s*:", r"valida[çc][ãa]o\s*:", r"revers[ãa]o\s*:")
    ):
        print("Corpo longform pt_BR exige Motivação:, Validação: e Reversão:", file=sys.stderr)
        return 2
    print("Guardas de mensagem aprovadas")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
