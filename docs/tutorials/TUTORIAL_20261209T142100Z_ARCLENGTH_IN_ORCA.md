# Tutorial — Using Arclength with Orca ADE (public)

Audience: developers who have Orca ADE/IDE and want ArclengthContinuation as a coding agent and/or a CLI remote control for Orca.

> Status: **draft aligned to SPEC ARC-ORCA R2**. Commands marked _planned_ are specified but may not ship until R2 lands on the integration repo.

## What you will do

1. Install the `arclen` CLI.
2. Open your project in Orca.
3. Register Arclength as an agent option (_planned_).
4. Control Orca from the terminal and from `/` commands inside Arclength (_planned_).

## Prerequisites

- Orca ADE/IDE installed and able to open a worktree.
- Node.js 20+ (for the CLI).
- A checkout of ArclengthContinuation (**prefer the public repo** for released builds; integration repo for contributors).

## Install `arclen` (today)

```bash
git clone https://github.com/lgallindo/arclengthcontinuation.git
cd arclengthcontinuation/extensions/cli
npm ci --ignore-scripts   # or bun install, per project docs
npm run build
# Temporary: run without global install
node dist/arclen.js --help
# Optional global link (when you accept 0.0.0-dev quality):
# npm link
```

Verify:

```bash
node dist/arclen.js -p "reply with pong only"
```

## Use Arclength inside Orca

1. In Orca, **Open** the folder you want to work on (File → Open / worktree flow).
2. Start an agent session and pick **Arclength** when the runtime list includes it (_planned_ — today you can run `arclen` in an Orca terminal against that cwd).
3. Prefer headless for scripts: `arclen -p "…"` from the project root.

## Control Orca from Arclength CLI (_planned_)

```bash
arclen orca status
arclen orca workspaces list
arclen orca open --path "$PWD"
# Remote (fail closed without --host):
arclen orca --host user@other-machine status
arclen orca --sensitive workspaces prune --dry-run
```

## Control Orca from `/` commands (_planned_)

Inside an Arclength TUI session:

```text
/orca status
/orca workspaces
/orca open .
```

Sensitive actions prompt for confirmation unless `-y` / `/orca … --yes` was used.

## Checklist de saída

- [ ] `node dist/arclen.js --help` prints usage
- [ ] Orca can open the project folder
- [ ] Headless `arclen -p` returns a model reply (with your config)
- [ ] (_R2_) `arclen orca status` returns JSON with reachable daemon/runtime
- [ ] (_R2_) Tutorial E2E script `e2e/orca-control.sh` exits 0 in dry-run

## E2E (contributor)

```bash
cd extensions/cli
ORCA_STUB=1 bash e2e/orca-control.sh   # planned harness
```

## Negative scope

| Fora                    | Dentro                                   |
| :---------------------- | :--------------------------------------- |
| Teaching someone Cursor | Installing and driving Arclength ↔ Orca |
| Replacing Orca’s editor | Agent runtime + control plane            |
| Public Dropbox/secrets  | Public clone + local config only         |
