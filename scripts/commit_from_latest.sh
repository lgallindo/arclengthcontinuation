#!/usr/bin/env bash
# COMMIT-AUTH-001 — único caminho permitido: LATEST_COMMIT + auditor + este script.
# Proibido: git commit solto, -m, --no-verify, --force.
set -euo pipefail

ROOT="$(git rev-parse --show-toplevel)"
cd "$ROOT"

AUTHORIZE=0
EXTRA=()
while [[ $# -gt 0 ]]; do
  case "$1" in
    --i-authorize-commit) AUTHORIZE=1; shift ;;
    -h|--help)
      cat <<'HELP'
Uso: scripts/commit_from_latest.sh --i-authorize-commit [--] [args extras do git commit]

1) Grave a mensagem longform em LATEST_COMMIT.
2) Auditor independente (git-commit-message-auditor) → PASS.
3) Rode este script com --i-authorize-commit.
HELP
      exit 0
      ;;
    --) shift; EXTRA+=("$@"); break ;;
    *) EXTRA+=("$1"); shift ;;
  esac
done

if [[ "$AUTHORIZE" -ne 1 ]]; then
  echo "Recusado: falta --i-authorize-commit." >&2
  exit 2
fi

LATEST="$ROOT/LATEST_COMMIT"
if [[ ! -f "$LATEST" ]]; then
  echo "Recusado: LATEST_COMMIT ausente na raiz do worktree." >&2
  exit 2
fi

export COMMIT_AUTHORIZED=1
# Compatível com datahub hook legado
export DATAHUB_COMMIT_AUTHORIZED=1

# Preferir quality_gate do datahub se existir; senão validador portátil do kit.
if [[ -f "$ROOT/app/scripts/quality_gate.py" ]]; then
  uv run --project app python "$ROOT/app/scripts/quality_gate.py" --root "$ROOT" commit-message "$LATEST"
elif [[ -f "$ROOT/scripts/validate_latest_commit.py" ]]; then
  python3 "$ROOT/scripts/validate_latest_commit.py" "$ROOT" "$LATEST"
else
  # Fallback: validador embutido via python -c com presets
  python3 - "$ROOT" "$LATEST" <<'PY'
import re, sys, pathlib
try:
    import yaml
except ImportError:
    print("PyYAML ausente; instale ou use scripts/validate_latest_commit.py", file=sys.stderr)
    sys.exit(2)
root, latest = map(pathlib.Path, sys.argv[1:3])
presets_path = root / ".commit" / "presets.yaml"
if not presets_path.is_file():
    print("preset ausente: .commit/presets.yaml", file=sys.stderr)
    sys.exit(2)
presets = yaml.safe_load(presets_path.read_text())
msg = latest.read_text()
subject, _, body = msg.partition("\n")
m = re.fullmatch(r"([a-z]+)\(([a-z0-9-]+)\)!?: (.+)", subject)
if not m or m[1] not in presets.get("types", {}) or m[2] not in presets.get("scopes", {}):
    print("Tipo ou escopo fora do preset", file=sys.stderr); sys.exit(2)
if len(subject) > presets.get("subject_max_chars", 72) or subject.endswith("."):
    print("Assunto inválido", file=sys.stderr); sys.exit(2)
if len(body.strip()) < 80 or not all(re.search(p, body, re.I) for p in (r"motiva", r"valida", r"revers")):
    print("Corpo longform exige Motivação/Validação/Reversão", file=sys.stderr); sys.exit(2)
print("Validação LATEST_COMMIT OK")
PY
fi

git commit -F "$LATEST" "${EXTRA[@]}"
unset COMMIT_AUTHORIZED DATAHUB_COMMIT_AUTHORIZED || true
echo "Commit criado a partir de LATEST_COMMIT (autorizado)."
