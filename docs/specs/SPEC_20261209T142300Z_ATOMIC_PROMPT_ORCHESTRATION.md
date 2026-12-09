# SPEC: Atomic Prompt Items as programmable orchestration workflow

## Intent

Turn the AGENTS.md **NONTRIVIAL-000…004** breakdown (Atomic Prompt Items, dependency graph, leaf intents, adversarial analysis, execution order, results table) into a **deterministic, testable workflow** inside Arclength’s minimal orchestrator (Ramal jobs + local runner) — not free-form prose only.

## Boundaries

- Trivial prompts skip the workflow (COMM-001).
- Graph format remains Graphviz DOT for human artifacts; machine form is JSON Schema.
- Does not require a heavyweight BPM engine; runner is a pure function over a workflow document + step handlers.
- LLM may assist **filling** fields; classification/order rules stay deterministic.
- One-shot poll forwards may emit Atomic Prompt packets for the main conversation.

## Acceptance

1. JSON Schema for: items `{id, description, class}`, edges, leaf intents, adversarial notes, results.
2. Classes enum: `Information_Provenance` | `Call_to_Action` | `Planning_Step`.
3. Runner computes roots/leaves, Kahn-style order with priority IP → CTA → PS among ready nodes.
4. Unit tests: diamond graph order; isolated node; reject cycles; trivial skip.
5. CLI: `arclen orch parse --file prompt.md` → workflow JSON; `arclen orch run --file wf.json`.
6. Golden fixture from a real multi-item user prompt.
7. SPEC/docs link back to `~/code/AGENTS.md` NONTRIVIAL-\* as normative prose source.

## AS-IS vs TO-BE

| AS-IS                                    | TO-BE                                                |
| :--------------------------------------- | :--------------------------------------------------- |
| Agents manually write tables/DOT in chat | Same structure as data + executable runner           |
| Easy to skip under pressure              | Gate: non-trivial jobs must attach workflow artifact |

## TDD plan

1. Schema + fixture tests first.
2. Topo+priority scheduler tests.
3. CLI thin wrappers last.
