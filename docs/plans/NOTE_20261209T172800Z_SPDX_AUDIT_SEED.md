# NOTE — SPDX audit seed (SPDX-AUDIT)

| Campo      | Valor                             |
| :--------- | :-------------------------------- |
| Escrito em | `2026-12-09T17:28:00Z`            |
| Branch     | `recovery/select-stash`           |
| Status     | Seed — full tree audit still open |

## Why this exists

Public release is blocked until Apache-2.0 upstream vs GPL-3.0-or-later fork modifications are consistent at file level (README already flags the gap).

## First observations (not a full audit)

- New Ramal/Orca/orch slice files under `extensions/cli/src/` carry `SPDX-License-Identifier: GPL-3.0-or-later`.
- Upstream Continue lineage remains Apache-2.0 in many packages; do not blanket-rewrite without provenance.
- Done looks like: inventory report with counts per identifier, notice files aligned, public promote unblocked.

## Negative scope

Does not rewrite license headers in this note. Does not claim the audit closed.
