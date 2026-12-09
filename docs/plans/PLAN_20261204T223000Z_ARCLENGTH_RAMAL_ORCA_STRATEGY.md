# Plano — Arclength rumo a orquestração de agentes, gestão de sistemas e integração Ramal/Orca

| Campo      | Valor                                                 |
| :--------- | :---------------------------------------------------- |
| Plano ID   | `PLAN_20261204T223000Z_ARCLENGTH_RAMAL_ORCA_STRATEGY` |
| Escrito em | `2026-12-04T22:30:00Z`                                |
| Status     | Proposto                                              |
| Prioridade | P0                                                    |

## Intenção

ArclengthContinuation há de evoluir de assistente de desenvolvimento derivado do Continue para um produto de **orquestração de agentes** e **suporte a gestão de sistemas**, sempre com **human in the loop**. A integração mais urgente há de ser com **Ramal** como plano de transporte/federação e com **Orca ADE/IDE** como superfície de trabalho e alvo operacional de agentes. Alternativas FOSS a Orca devem ser avaliadas, mas sem atrasar a trilha Ramal-first. Outro objetivo primário é permitir que **modelos locais simples** atinjam desempenho próximo ao de modelos grandes em projectos grandes de manutenção de sistemas, por meio de orquestração deliberada e ferramentas determinísticas, com **benchmarks explícitos**.

## Direção de produto

- **Núcleo do produto:** operador humano conduz agentes, aprova ações sensíveis, observa artefatos, estados e evidências.
- **Ramal:** malha de despacho, federação, presença, workers, published docs e observabilidade operacional.
- **Orca ADE/IDE:** front-end primário para gerir workspaces/sessões Orca e, também, runtime/opção de agente dentro de projetos Orca.
- **Arclength:** camada de experiência, políticas, prompts, UI/CLI e integração de ferramentas determinísticas.
- **SLM orchestration:** decompor projectos grandes de manutenção em etapas auditáveis para que modelos locais simples rendam acima do seu peso, com comparação formal contra baselines de modelos maiores.

## AS-IS

| Área              | AS-IS                                                                                                          |
| :---------------- | :------------------------------------------------------------------------------------------------------------- |
| Marca             | Ainda há resíduo Continue em docs, screenshots, IDs e links (`P7`, `P8-C-AMBIG`, `BL-002`, `BL-003`).          |
| API canônica      | Cliente já prefere `/arclen/info`, mas o Host de produção ainda carece de verificação final (`BL-004-SERVER`). |
| CLI               | `arclen` já é o nome curto escolhido, mas não há subcomandos explícitos para Ramal/orquestração.               |
| Orquestração      | O repo não expõe ainda contrato de job/worker/federação no produto Arclength.                                  |
| Ramal             | A malha home↔VPS foi estabilizada fora deste repo; Arclength ainda não a consome como capacidade nativa.      |
| Orca              | Integração ainda conceitual; nenhuma superfície formal no produto para gerir workspaces Orca.                  |
| Compilação/testes | Doravante, compilações e testes desta trilha devem ocorrer no VPS, não no host local.                          |

## TO-BE

| Área               | TO-BE                                                                                                                                          |
| :----------------- | :--------------------------------------------------------------------------------------------------------------------------------------------- |
| Marca              | Superfície pública e operacional Arclength-first; Continue apenas como proveniência upstream explícita.                                        |
| CLI                | `arclen` ganha comandos ou modo operacional para Ramal, jobs, status, artefatos e aprovações humanas.                                          |
| Orquestração       | Jobs internos com despacho, estado, artefatos, cancelamento, aprovação e auditoria.                                                            |
| Gestão de sistemas | Fluxos assistidos para inspeção, diagnóstico e execução controlada sobre sistemas, sempre com confirmação humana.                              |
| Orca               | Arclength opera como front-end para workspaces/sessões Orca e como opção de agente dentro de projetos Orca.                                    |
| FOSS alternatives  | Matriz de avaliação comparando Orca com alternativas FOSS antes de acoplamentos irreversíveis.                                                 |
| CI operacional     | Build/test/E2E do lane de orquestração executados no VPS.                                                                                      |
| Benchmarks         | Suite de benchmarks para medir se orquestração + tooling permitem a SLM local competir com baseline de modelo maior em manutenção de sistemas. |

## Ordem mínima de execução

1. **Ramal-first**: formalizar Arclength como cliente/produto do Ramal.
2. **Contrato mínimo de orquestração**: spawn/status/cancel/artifacts com aprovação humana.
3. **Rebranding operacional**: resolver a superfície pública que ainda fala “Continue”.
4. **Integração Orca**: gestão de workspaces e opção de runtime/agente Orca.
5. **Benchmarks SLM**: medir desempenho de orquestração contra baseline de modelo grande.
6. **Avaliação FOSS**: alternativas a Orca sem bloquear o avanço do produto.
7. **Gestão de sistemas**: receitas/fluxos assistidos em cima do mesmo contrato de job.

## Fast-forward da trilha Ramal

### Fase R0 — documentação e contrato

- Especificar o primeiro slice de integração Arclength↔Ramal.
- Publicar decisão no bus local e no próprio Ramal.
- Fixar a regra: **compiles e testes no VPS** para este lane.

### Fase R1 — MVP do produto sobre Ramal

- `arclen` despacha job controlado ao Ramal.
- `arclen` consulta estado e artefatos do job.
- Toda ação operacional sensível exige confirmação humana explícita.
- Evidências retornam ao operador de modo legível e auditável.

### Fase R2 — integração Orca

- Ler estado de workspaces/sessões Orca.
- Permitir que o operador escolha Orca como alvo/ambiente do job.
- Permitir Orca como opção de agente/runtime dentro de projetos compatíveis.

### Fase R3 — sistema operacional e múltiplos runtimes

- Runbooks assistidos de gestão de sistemas.
- Seleção explícita de runtime/agente (`Arclength`, `Orca`, alternativas FOSS).
- Ramal como barramento comum entre todos.

### Fase R4 — benchmarks de desempenho orquestrado

- Definir tarefas representativas de manutenção de sistemas em escala realista.
- Executar baseline com modelo maior e fluxo simples.
- Executar baseline com SLM local sem orquestração.
- Executar SLM local com orquestração Arclength+Ramal.
- Comparar qualidade, custo, tempo, intervenção humana e taxa de recuperação.

## Alternativas FOSS a considerar

Estas alternativas permanecem **em avaliação**, não aprovadas de antemão:

- **Goose** — já presente no ecossistema local; candidato natural para runtime ferramental.
- **Aider** — candidato a fluxo local-first orientado a patch/terminal.
- **OpenHands-style runtimes** — candidato para workflows mais agentic, se o custo operacional couber.

Critério de done desta avaliação: uma matriz curta comparando capacidade de workspace, observabilidade, controle humano, integração com Ramal e custo operacional no VPS.

## Benchmarks a estabelecer

| ID     | O que medir                                            | Por que importa                                | Como fica pronto                                                      |
| :----- | :----------------------------------------------------- | :--------------------------------------------- | :-------------------------------------------------------------------- |
| BM-001 | Tarefas de manutenção de sistemas em projectos grandes | Sem tarefas estáveis não há comparação honesta | Suite de tarefas com input, critério de sucesso e artefatos esperados |
| BM-002 | Baseline de modelo grande sem orquestração elaborada   | Precisamos saber o teto de referência          | Corridas repetíveis com registro de custo/tempo/qualidade             |
| BM-003 | SLM local puro                                         | Mede a linha de base “sem truques”             | Corridas repetíveis com mesmos artefatos                              |
| BM-004 | SLM local com orquestração Arclength+Ramal             | Mede o ganho real da arquitetura proposta      | Relatório comparativo mostrando aproximação ou superação relevante    |
| BM-005 | Intervenção humana                                     | Human in the loop é requisito, não ruído       | Métricas de número/tipo de aprovações e correções                     |

## Próximos itens abertos

| ID        | O que é                                                            | Por que continua aberto                                                             | Como fica pronto                                                        |
| :-------- | :----------------------------------------------------------------- | :---------------------------------------------------------------------------------- | :---------------------------------------------------------------------- |
| ARC-R0    | Especificar o slice Ramal-first do produto                         | Fechado nesta sessão (SPEC + CLI + testes)                                          | SPEC em `docs/specs/` com testes/E2E definidos                          |
| ARC-BRAND | Fechar `P7` / `P8-C-AMBIG` / `BL-002` / `BL-003` / `BL-004-SERVER` | A marca e os contratos públicos ainda não estão coerentes                           | Superfície pública, screenshots e `/arclen/info` coerentes              |
| ARC-ORCA  | Definir contrato Orca front-end + runtime                          | Requisito prioritário, mas ainda só verbal                                          | Plano+SPEC com limites e primeiro slice executável                      |
| ARC-VPS   | Transferir build/test deste lane para VPS                          | Quase fechado: RUNBOOK + regra ARC-VPS-001 + corrida verde; falta E2E live federado | Runbook/comandos de validação apontando só para o VPS + evidência verde |
| ARC-BENCH | Formalizar benchmark de SLM orquestrado                            | Objetivo estratégico recém-explicitado ainda não tem suite                          | SPEC/plan da suite + métricas + primeiros cenários                      |

## Primeiro slice recomendado

O menor caminho útil há de ser:

1. adicionar SPEC de integração Arclength↔Ramal;
2. introduzir comando mínimo de CLI para **despachar** job ao Ramal;
3. acrescentar comando mínimo para **consultar estado**;
4. exigir confirmação humana para qualquer job marcado como operacional/sensível;
5. validar tudo por testes e E2E **no VPS**.

## Mapa mínimo de implementação

| Área                     | Ficheiros prováveis                                                           | Papel                                                      |
| :----------------------- | :---------------------------------------------------------------------------- | :--------------------------------------------------------- |
| Registro de comando      | `extensions/cli/src/index.ts`                                                 | Introduzir família de subcomandos `ramal`                  |
| Implementação do comando | `extensions/cli/src/commands/ramal.ts` (novo)                                 | `dispatch`, `status` e gate humano                         |
| Opções comuns            | `extensions/cli/src/shared-options.ts`                                        | Herdar config/verbose/model/agent quando necessário        |
| Cliente HTTP             | `extensions/cli/src/util/ramalClient.ts` (novo) ou extensão de util existente | Chamar base URL do Ramal sem misturar com a API SaaS atual |
| Testes unitários         | `extensions/cli/src/commands/ramal*.test.ts`                                  | Pedido, parsing, gate humano                               |
| E2E                      | `extensions/cli/e2e/*ramal*.sh`                                               | Fluxo mínimo no VPS                                        |

### Nota de desenho

O repositório já possui:

- um ponto central de registro de subcomandos em `extensions/cli/src/index.ts`;
- padrão de comando dedicado em `extensions/cli/src/commands/*.ts`;
- um `apiClient` orientado à API do produto, não ao Ramal.

Logo, o caminho mínimo e mais limpo é **não** reaproveitar diretamente `apiClient.ts` para Ramal; convém criar um cliente separado para o barramento operacional.
