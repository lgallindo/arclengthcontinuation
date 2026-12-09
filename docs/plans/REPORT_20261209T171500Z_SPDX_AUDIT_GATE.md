# REPORT — SPDX audit gate (public promote)

| Campo      | Valor                         |
| :--------- | :---------------------------- |
| Escrito em | `2026-12-09T17:15:00Z`        |
| Status     | Em curso — inventário inicial |

## Inventário rápido (authoring host)

Comando de referência:

```bash
cd /home/lugatj/code/foss/arclength-continuation
rg -l 'SPDX-License-Identifier' -g '!node_modules' -g '!.git' -g '!dist' -g '!**/dist/**' | wc -l
rg -l 'SPDX-License-Identifier' -g '*.ts' -g '!node_modules' | head
```

Achados nesta sessão:

- Há cabeçalhos `GPL-3.0-or-later` em arquivos novos do lane Ramal/Orca (ex.: `ramalPoll.ts`, `orca.ts`).
- Grande parte do núcleo Continue herdado ainda **não** tem SPDX por arquivo.
- README público agora aponta este relatório como gate.

## Critério de pronto (promote público de pacotes)

1. Política por origem: Apache-2.0 (upstream) vs GPL-3.0-or-later (fork).
2. `reuse lint` (ou equivalente) limpo no tree a promover.
3. NOTICE alinhado.
4. Sem sausage (`.local/`, handoff, credenciais).

## Gate determinístico (script)

```bash
python3 scripts/spdx_gate.py inventory
python3 scripts/spdx_gate.py check --baseline docs/plans/spdx_gate_baseline.json
```

Regras do `check` (tip atual):

1. Zero ponteiros Git LFS rastreados (texto `version https://git-lfs.github.com/spec/v1`).
2. Globs do slice Ramal/Orca/orch **devem** ter `SPDX-License-Identifier`.
3. Identificadores fora da allow-list falham.
4. Com `--baseline`, falha se `missing_spdx_text` crescer.

Baseline canônica: `docs/plans/spdx_gate_baseline.json` (apenas contagens).

## Próximo passo operacional

Correr inventário completo no VPS/integration tip e abrir issues por diretório (`core/`, `extensions/`, `gui/`) para reduzir `missing_spdx_text` sem regressão do baseline.
