# SPEC: ARC-ORCA R2 — Arclength as Orca control plane + in-ADE agent

## Intent

Make Arclength usable **inside** Orca ADE as an agent/runtime option, and usable **from Arclength** as a control interface for a local or remote Orca (CLI flags and `/` commands), always with human-in-the-loop for sensitive actions.

## Boundaries

- Does not replace Orca ADE UI for day-to-day editing.
- Does not require Orca source modifications in the first slice if CLI/`orca-ide` IPC suffices.
- Remote Orca = another machine reachable via SSH and/or Ramal job payload; no implicit trust.
- Sensitive: create/destroy workspaces, kill sessions, remote exec → `--sensitive` / confirm / `-y`.
- Public tutorial must not leak private paths or tokens.

## Acceptance

1. `arclen orca status` shows daemon/runtime reachability (JSON + human).
2. `arclen orca workspaces list` lists known worktrees/workspaces from Orca state or documented probe.
3. `arclen orca open --path <dir>` / `arclen orca open --workspace <id>` opens or focuses (local).
4. `arclen orca --host <ssh|ramal-id> …` targets remote with explicit host (fail closed if missing).
5. In-session `/orca status|workspaces|open …` mirrors CLI.
6. Tutorial for general public exists and is E2E-tested (scripted steps against stub or dry-run).
7. Unit tests for argument parsing + sensitive gate; E2E `e2e/orca-control.sh` with stub binary.
8. Document install: `arclen` on PATH + Orca agent entry (how to register Arclength as ADE agent).

## AS-IS vs TO-BE

| AS-IS                              | TO-BE                                                             |
| :--------------------------------- | :---------------------------------------------------------------- |
| Orca opens arclength worktree only | Arclength can query/control Orca; Orca can run Arclength as agent |
| No `arclen orca`                   | Full minimal control surface above                                |

## TDD plan

1. Stub `orca-ide` fake returning fixed JSON for status/workspaces.
2. Red tests for CLI parse + remote fail-closed.
3. Green implementation calling stub/real.
4. Tutorial E2E walks public steps in dry-run mode.

## Tutorial

`docs/tutorials/TUTORIAL_20261209T142100Z_ARCLENGTH_IN_ORCA.md`
