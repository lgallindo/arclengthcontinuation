# NOTE — P8-B Tier B fake absolute paths are intentional

| Field      | Value                                                   |
| :--------- | :------------------------------------------------------ |
| Note ID    | `NOTE_20261203T173343Z_P8B_TIER_B_FIXTURES_INTENTIONAL` |
| Closes     | P8-B / TD-003 (documentation decision)                  |
| Written at | `2026-12-03T17:33:43Z`                                  |

## Decision

Test fixtures that use portable fake absolute paths such as `/home/user`, `/Users/user/...`, or `file:///home/user/...` are **intentional**. They are not machine-local paths from developer workstations and must not be “fixed” into operator home directories.

## Why

- Tier A (real machine / self-host blockers) was already cleaned in the rebrand wave.
- These fixtures exercise path parsing, URI schemes, and home-directory detection without depending on the runner’s `$HOME`.
- Normalizing every fixture to `os.tmpdir()` would couple assertions to host layout and obscure URI/scheme coverage.

## Policy going forward

1. Keep fake absolute fixtures in unit tests unless a test truly needs a writable temp tree — then use `fs.mkdtemp` / Vitest temp helpers **inside the test**, not a hardcoded developer path.
2. Do not introduce real workstation paths (`/home/lugatj/...`) into tracked tests.
3. New path scans classifying `/home/user`-style strings as Tier B should cite this note.

## Evidence (representative)

- `extensions/cli/src/services/AgentFileService.test.ts` — `file:///home/user/agent.md`
- `extensions/cli/src/util/isInHomeDirectory.test.ts` — mocked `/home/user`
- `core/config/profile/doLoadConfig.vitest.ts` — `vscode-remote://…/home/user/.continue/…`
- `gui/src/context/MockIdeMessenger.ts` — `file:///Users/user/workspace…`
