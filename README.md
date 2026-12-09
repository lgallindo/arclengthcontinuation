<h1 align="center">ArclengthContinuation</h1>

<p align="center">
  <strong>ArclengthContinuation</strong> — agent orchestration and human-in-the-loop
  system management. CLI first (<code>arclen</code>), with VS Code and JetBrains surfaces.
</p>

<div align="center">

<a href="./LICENSE-COPYLEFT.md"><img src="https://img.shields.io/badge/Fork_Modifications-GPL--3.0--or--later-7A8F6E?style=flat-square" /></a>
<a href="./LICENSE"><img src="https://img.shields.io/badge/Upstream_Base-Apache--2.0-606078?style=flat-square" /></a>

</div>

<p align="center">
  <img src="media/github-readme.png" alt="ArclengthContinuation identity banner" width="100%" />
</p>

## What this is

ArclengthContinuation coordinates **local and remote agents** for software and
systems work: dispatch jobs, keep humans in the loop for sensitive actions, and
prefer **small local models** plus deterministic tools over one-shot giant prompts.

| Surface                 | Role                                                        |
| :---------------------- | :---------------------------------------------------------- |
| **`arclen` CLI**        | Primary interface — chat, Ramal, Orca, Atomic Prompt `orch` |
| **Ramal**               | Agent-to-agent transport / federation (separate project)    |
| **Orca ADE**            | Preferred front-end / control plane when available          |
| **VS Code / JetBrains** | Editor extensions (lineage shared with the upstream base)   |

Visual system: Paper / Ink / Oxide / Sage — see [`docs/PRODUCT_IDENTITY.md`](docs/PRODUCT_IDENTITY.md).

## Repositories

| Remote                                                                                                                          | Use                                  |
| :------------------------------------------------------------------------------------------------------------------------------ | :----------------------------------- |
| **Public** [`lgallindo/arclengthcontinuation`](https://github.com/lgallindo/arclengthcontinuation)                              | Cleared material for the open public |
| **Integration** [`lgallindo/arclengthcontinuation-integration`](https://github.com/lgallindo/arclengthcontinuation-integration) | Day-to-day WIP (private)             |

Promote to public only after hygiene, SPDX (`scripts/spdx_gate.py`), and identity gates.

## Quick start (CLI + LiteLLM)

```bash
cd extensions/cli
npm ci --ignore-scripts
npm run build
```

Point models at an **OpenAI-compatible** LiteLLM (or llama-server) endpoint via
`~/.continue/config.yaml` — full recipe: [`docs/LOCAL_TESTING_LITELLM.md`](docs/LOCAL_TESTING_LITELLM.md).

```bash
arclen -p "Reply with the single word pong."
arclen ramal poll status
ORCA_STUB=1 arclen orca status
arclen orch order extensions/cli/src/orch/fixtures/diamond.json --json
```

## Guiding principles

1. **Local-first** — optimize for local models; keep cloud compatibility open.
2. **SLMs via planning** — many planning calls beat one giant shot.
3. **Deterministic tools** — prefer tools over free-form guesswork.
4. **Opinionated SDD** — Intent / Boundaries / Acceptance + tests + CLI E2E
   ([`SPEC_DRIVEN_DEVELOPMENT.md`](SPEC_DRIVEN_DEVELOPMENT.md)).
5. **Human in the loop** — sensitive Ramal/Orca actions require confirmation.

## Components

- [CLI (`arclen`)](extensions/cli)
- [VS Code extension](extensions/vscode)
- [JetBrains plugin](extensions/intellij)
- [Core packages](core)
- [TypeScript SDK](packages/continue-sdk/typescript) (path name retained; package scope `@arclength-continuation`)

## Licensing

Upstream Apache-2.0: [LICENSE](LICENSE). ArclengthContinuation modifications:
GPL-3.0-or-later — [LICENSE-COPYLEFT.md](LICENSE-COPYLEFT.md).

SPDX gate: `python3 scripts/spdx_gate.py check --baseline docs/plans/spdx_gate_baseline.json`.

## Attribution

This repository incorporates FOSS code originally developed in the
[Continue](https://github.com/continuedev/continue) project (Apache-2.0). Product
name, CLI (`arclen`), identity, and orchestration lane are **ArclengthContinuation**.
Continue is upstream provenance, not the product brand.

Operator build notes (not product chrome): [lgallindo.github.io](https://lgallindo.github.io/en_US/).
