# Runbook — validação no VPS para o lane Arclength↔Ramal

| Campo         | Valor                                                         |
| :------------ | :------------------------------------------------------------ |
| Runbook ID    | `RUNBOOK_20261204T224000Z_VPS_ONLY_VALIDATION_FOR_RAMAL_LANE` |
| Escrito em    | `2026-12-04T22:40:00Z`                                        |
| Atualizado em | `2026-12-04T23:25:00Z`                                        |
| Status        | Ativo para o lane Ramal-first                                 |

## Regra

Para o lane Arclength↔Ramal, **compile, testes e E2E ocorrem no VPS**. O host local pode redigir SPECs, planos e código, mas não é o lugar canônico para declarar o slice validado.

## Objetivo

Assegurar que:

1. o slice Ramal-first roda em ambiente próximo ao operacional;
2. os benchmarks futuros de SLM orquestrado nasçam já no mesmo terreno;
3. o histórico de validação permaneça compatível com a meta de gestão de sistemas.

## Checkout canônico no VPS

| Item               | Valor                                                                                          |
| :----------------- | :--------------------------------------------------------------------------------------------- |
| Host               | Contabo `vmi3415985` (`lgallindo@84.247.173.20`)                                               |
| Tree atual do lane | `/home/lgallindo/code/foss/arclength-continuation-vpslane-20261204T224407Z`                    |
| Sync preferido     | rsync **estreito** de `extensions/cli/src/**` + `extensions/cli/e2e/ramal-*.sh` + docs do lane |

## Sequência mínima (comandos concretos)

No autor (WSL), após editar o slice:

```bash
SRC=/home/lugatj/code/foss/arclength-continuation
DST=lgallindo@84.247.173.20:/home/lgallindo/code/foss/arclength-continuation-vpslane-20261204T224407Z
rsync -az --relative \
  "$SRC/./extensions/cli/src/commands/ramal.ts" \
  "$SRC/./extensions/cli/src/commands/ramal.test.ts" \
  "$SRC/./extensions/cli/src/util/ramalClient.ts" \
  "$SRC/./extensions/cli/src/util/ramalClient.test.ts" \
  "$SRC/./extensions/cli/src/index.ts" \
  "$SRC/./extensions/cli/e2e/ramal-dispatch-status.sh" \
  "$SRC/./docs/plans/RUNBOOK_20261204T224000Z_VPS_ONLY_VALIDATION_FOR_RAMAL_LANE.md" \
  "$SRC/./docs/plans/PLAN_20261204T223000Z_ARCLENGTH_RAMAL_ORCA_STRATEGY.md" \
  "$SRC/./docs/specs/SPEC_20261204T223500Z_ARCLENGTH_RAMAL_FIRST_INTEGRATION.md" \
  "$DST/"
```

No VPS:

```bash
cd /home/lgallindo/code/foss/arclength-continuation-vpslane-20261204T224407Z/extensions/cli
# Se husky/hooks bloquearem install:
npm ci --ignore-scripts
# Testes focados do slice (não declarar árvore inteira verde se tsc baseline falhar):
npx vitest run src/commands/ramal.test.ts src/util/ramalClient.test.ts
# Build mínimo se dist/arclen.js ausente:
npm run build
# E2E mock do fluxo dispatch/list/status:
bash e2e/ramal-dispatch-status.sh
```

## Evidência mínima

| Item             | Exemplo de evidência                                                                     |
| :--------------- | :--------------------------------------------------------------------------------------- |
| Commit / branch  | SHA + branch do checkout no VPS (ou stamp do tree `vpslane-*`)                           |
| Compile / build  | `npm run build` exit 0 **ou** gap documentado se baseline upstream bloquear              |
| Testes unitários | `vitest run …ramal…` exit 0 + contagem                                                   |
| E2E              | `bash e2e/ramal-dispatch-status.sh` → `E2E PASS`                                         |
| Endpoint Ramal   | mock local na E2E; live `RAMAL_BASE_URL` apenas quando o operador pedir corrida federada |

## Critério de pronto

Este runbook fica plenamente pronto quando o primeiro slice `arclen ramal` tiver:

- comandos de validação escritos aqui de forma concreta;
- um checkout VPS definido;
- evidência de pelo menos uma corrida verde do slice (unit + E2E) no VPS.
