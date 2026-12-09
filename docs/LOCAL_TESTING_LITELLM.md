# Local testing with LiteLLM (OpenAI-compatible)

Arclength CLI (`arclen`) talks to models through the same **OpenAI-compatible**
config shape as the upstream lineage: `provider: openai` + `apiBase` + `apiKey`.
LiteLLM is the recommended gateway for TJPE Staging/Production and for local
proxies.

## Where configs live (ask Ramal / peers)

| Source                           | Path / URL                                                                  | Notes                                         |
| :------------------------------- | :-------------------------------------------------------------------------- | :-------------------------------------------- |
| Workstation Continue/Arclen home | `~/.continue/config.yaml`                                                   | Live models; never commit secrets             |
| Teaching LiteLLM example         | `~/code/teaching/recomendador-bentoml/material/litellm/config.example.yaml` | Ollama + cloud aliases                        |
| Autonomia monitor template       | `~/code/autonomia/autonomia-monitoramento/litellm_config.yaml`              | Ops stack                                     |
| TJPE Staging LiteLLM             | `https://litellm.stg.cloud.tjpe.jus.br/`                                    | Needs `LITELLM_KEY_STG` (HKCU / secret store) |
| TJPE Prod LiteLLM                | `https://litellm.cloud.tjpe.jus.br/`                                        | Separate key; do not reuse STG                |
| Ramal request slug               | `published/arclength-request-litellm-config.md`                             | Peer replies for fresh paths                  |

Do **not** paste live API keys into Git or chat. Prefer mask `sk-…` + last 4.

## Minimal `~/.continue/config.yaml` (LiteLLM)

```yaml
name: Local LiteLLM
version: 1.0.0
schema: v1

models:
  - name: LiteLLM default
    provider: openai
    model: <model-name-as-exposed-by-litellm>
    roles:
      - chat
      - edit
      - apply
    apiBase: https://litellm.stg.cloud.tjpe.jus.br/v1
    apiKey: ${LITELLM_KEY_STG}
```

Local OpenAI-compatible proxy (llama-server / Ollama via LiteLLM):

```yaml
apiBase: http://127.0.0.1:4000/v1
apiKey: sk-local-not-secret
model: loja-chat
```

## Build CLI

```bash
cd extensions/cli
npm ci --ignore-scripts
npm run build
# optional PATH wrapper
printf '%s\n' '#!/usr/bin/env bash' \
  "exec node \"$PWD/dist/arclen.js\" \"\$@\"" \
  > ~/.local/bin/arclen && chmod +x ~/.local/bin/arclen
```

## Smoke

```bash
# Model path (uses ~/.continue/config.yaml)
arclen -p "Reply with the single word pong."

# Ramal / Orca / orch (no LLM required for stubs)
arclen ramal poll status
ORCA_STUB=1 arclen orca status
arclen orch order extensions/cli/src/orch/fixtures/diamond.json --json

# SPDX gate
python3 scripts/spdx_gate.py check --baseline docs/plans/spdx_gate_baseline.json
```

## Staging LiteLLM checks (ops)

Authenticated probes (Bearer key from secret store):

- `GET /health/readiness`
- `GET /cache/ping` (only if cache configured)
- `GET /metrics/` (trailing slash on STG)

See also Autonomia observability handoff under `openwebui-tokens/` (host paths; not in this repo).
