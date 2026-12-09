# Arclength × Ramal — site de arquitetura, status e E2E

| Campo        | Valor                                                              |
| :----------- | :----------------------------------------------------------------- |
| Site ID      | `SITE_20261204T232500Z_ARCLENGTH_RAMAL_ORCHESTRATION_ARCHITECTURE` |
| Publicado em | `2026-12-04T23:25:00Z`                                             |
| Slug Ramal   | `arclength-ramal-orchestration-architecture.md`                    |
| Status       | R1 slice em curso; R0 docs fechados                                |

## Intenção de longo prazo

ArclengthContinuation deixa de ser só um fork de Continue e passa a ser **orquestração de agentes + apoio a gestão de sistemas**, sempre com **human in the loop**. Ramal é o plano de transporte/federação; Orca ADE/IDE é a superfície/runtime primária; alternativas FOSS a Orca são avaliadas sem atrasar Ramal-first. Um objetivo explícito é fazer **SLMs locais** aproximarem o desempenho de modelos grandes em manutenção de sistemas grandes, via decomposição + ferramentas determinísticas, medido por benchmarks BM-001…BM-005.

## Status actual (2026-12-04)

| ID     | Item                                    | Estado                   | Evidência                                                                                    |
| :----- | :-------------------------------------- | :----------------------- | :------------------------------------------------------------------------------------------- |
| ST-001 | Peers permanentes home↔VPS             | Feito                    | systemd + `ensure_tunnels` `-R 28787`; health com `peers`                                    |
| ST-002 | PLAN + SPEC Ramal-first                 | Feito                    | `PLAN_…_ARCLENGTH_RAMAL_ORCA_STRATEGY`, `SPEC_…_RAMAL_FIRST`                                 |
| ST-003 | CLI `arclen ramal dispatch/status/list` | Feito (local + sync VPS) | `extensions/cli/src/commands/ramal.ts`                                                       |
| ST-004 | Gate humano `--sensitive`               | Feito                    | testes unitários de confirmação                                                              |
| ST-005 | RUNBOOK VPS-only                        | Feito                    | `RUNBOOK_…_VPS_ONLY_VALIDATION…`                                                             |
| ST-006 | E2E mock dispatch/list/status           | Feito no VPS             | `e2e/ramal-dispatch-status.sh` → `E2E PASS`; vitest 16/16 no tree `vpslane-20261204T224407Z` |
| ST-007 | Suite BM-001…005                        | Aberto                   | falta SPEC de suite + primeiros cenários                                                     |
| ST-008 | Orca front-end/runtime slice            | Aberto                   | só verbal / plano                                                                            |
| ST-009 | Brand ledger P7/P8/BL-\*                | Aberto                   | dívida de marca pré-existente                                                                |

### Legenda ST-\*

- ST-001 — malha de peers durable.
- ST-002 — artefatos de planeamento/SPEC no repo.
- ST-003 — superfície CLI mínima.
- ST-004 — confirmação humana para despachos sensíveis.
- ST-005 — regra e comandos de validação no VPS.
- ST-006 — harness E2E do slice.
- ST-007 — benchmarks SLM orquestrado (ARC-BENCH).
- ST-008 — integração Orca (ARC-ORCA).
- ST-009 — rebranding operacional (ARC-BRAND).

## Itens abertos (COMM-OPEN)

| ID           | O que é                                                  | Por que continua aberto                                                     | Como fica pronto                                                               |
| :----------- | :------------------------------------------------------- | :-------------------------------------------------------------------------- | :----------------------------------------------------------------------------- |
| ARC-BENCH    | Suite BM-001…005 para SLM orquestrado vs modelo grande   | Objectivo estratégico declarado; ainda sem suite executável                 | SPEC/plan da suite + métricas + primeiro cenário corrido no VPS                |
| ARC-ORCA     | Contrato Orca como front-end e como runtime/agente       | Prioritário, mas R1 Ramal ainda em prova                                    | Plano+SPEC com limites e primeiro slice executável                             |
| ARC-BRAND    | Fechar P7 / P8-C-AMBIG / BL-002 / BL-003 / BL-004-SERVER | Dívida de marca/contratos públicos pré-existente                            | Superfície pública, screenshots e `/arclen/info` coerentes                     |
| ARC-E2E-LIVE | E2E federado contra worker real (não só mock)            | Mock cobre contrato CLI; spawn real exige janela de recurso + worker online | Script E2E live com job_id observável em `/status/api.json` e exit documentado |

## Contrato E2E do slice R1

1. `arclen ramal dispatch "<prompt>" [--job-id …] [--sensitive -y]` → despacho `worker.spawn`.
2. `arclen ramal list` → snapshot open/closed.
3. `arclen ramal status <jobId>` → campos legíveis (status, runtime, owner, exit).
4. Validação canónica: VPS + `bash extensions/cli/e2e/ramal-dispatch-status.sh`.

## C4 — contexto

```mermaid
C4Context
title Arclength orchestration context
Person(op, "Operator", "Human in the loop")
System(alc, "ArclengthContinuation", "CLI/UI policies, prompts, HITL gates")
System_Ext(ramal, "Ramal", "A2A switchboard, peers, workers, docs")
System_Ext(orca, "Orca ADE/IDE", "Primary workspace/runtime surface")
System_Ext(slm, "Local SLM", "Small model used under orchestration")
Rel(op, alc, "Approves sensitive actions, reads evidence")
Rel(alc, ramal, "dispatch / status / publish")
Rel(alc, orca, "Manage workspaces; optional agent runtime")
Rel(ramal, slm, "Worker runtimes may invoke SLM")
Rel(op, orca, "Works in ADE when chosen")
```

## C4 — contentores

```mermaid
C4Container
title Arclength Ramal-first containers
Person(op, "Operator")
Container(cli, "arclen CLI", "TypeScript", "ramal dispatch/list/status")
Container(client, "ramalClient", "TypeScript", "HTTP to Ramal central/docs")
System_Ext(central, "Ramal central :8787/:8765", "despachos, presence, peers")
System_Ext(docs, "Ramal docs :8877", "published MD + /status/api.json")
System_Ext(worker, "ramal-worker", "worker.spawn executor")
Rel(op, cli, "commands")
Rel(cli, client, "uses")
Rel(client, central, "POST /v0/despachos")
Rel(client, docs, "GET /status/api.json")
Rel(central, worker, "enqueue worker.spawn")
Rel(worker, docs, "job stubs visible on status")
```

## UML — sequência do slice

```mermaid
sequenceDiagram
  actor Op as Operator
  participant CLI as arclen ramal
  participant Central as Ramal central
  participant Worker as ramal-worker
  participant Status as docs /status/api.json

  Op->>CLI: dispatch prompt [--sensitive]
  alt sensitive without --yes
    CLI->>Op: confirm y/N
    Op-->>CLI: y
  end
  CLI->>Central: POST /v0/despachos worker.spawn
  Central-->>CLI: envelope id (+ optional job_id)
  Central->>Worker: enqueue
  Worker->>Status: update job stub
  Op->>CLI: list / status jobId
  CLI->>Status: GET /status/api.json
  Status-->>CLI: open/closed jobs
  CLI-->>Op: readable status
```

## UML — componentes CLI

```mermaid
classDiagram
  class index_ts {
    +ramal dispatch
    +ramal list
    +ramal status
  }
  class ramal_ts {
    +dispatchRamalJob()
    +listRamalJobs()
    +getRamalJobStatus()
    +confirmSensitiveDispatch()
    +extractDispatchIds()
  }
  class ramalClient_ts {
    +getDefaultRamalBaseUrl()
    +getDefaultRamalStatusBaseUrl()
    +ramalRequest()
  }
  index_ts --> ramal_ts
  ramal_ts --> ramalClient_ts
```

## Planos e SPECs âncora

- `docs/plans/PLAN_20261204T223000Z_ARCLENGTH_RAMAL_ORCA_STRATEGY.md`
- `docs/specs/SPEC_20261204T223500Z_ARCLENGTH_RAMAL_FIRST_INTEGRATION.md`
- `docs/plans/RUNBOOK_20261204T224000Z_VPS_ONLY_VALIDATION_FOR_RAMAL_LANE.md`

## Critério de coerência deste site

Este documento está coerente quando:

1. os IDs ST-\* batem com artefatos reais no repo;
2. os diagramas descrevem só o que o código/SPEC já prometem (sem inventar UI Orca);
3. a secção de abertos cumpre COMM-OPEN (o quê / porquê / done);
4. após publish no Ramal, `/render` ou `view.html` mostra Mermaid e o texto bate com o ficheiro local.
