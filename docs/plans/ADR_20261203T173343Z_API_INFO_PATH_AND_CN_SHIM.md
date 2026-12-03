# ADR — API info path and optional `cn` shim

| Field      | Value                                                                   |
| :--------- | :---------------------------------------------------------------------- |
| ADR ID     | `ADR_20261203T173343Z_API_INFO_PATH_AND_CN_SHIM`                        |
| Status     | Accepted (client landed; server alias still required)                   |
| Closes     | BL-004, BL-005 (decision); server cutover remains operational follow-up |
| Written at | `2026-12-03T17:33:43Z`                                                  |

## Context

The CLI version probe still called `https://api.arclength-continuation.dev/cn/info`. Backlog items asked whether that path should become `/alc/info` or `/arclen/info`, and whether a thin `cn` CLI binary shim should ship.

The chosen CLI short name is already **`arclen`** (not `alc` / `cn`). Shipping a second public binary name without a migration story recreates PATH collision debt.

## Decision

| ID      | Decision                                                                                                                                                                                      |
| :------ | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| DEC-001 | Canonical HTTP path is **`/arclen/info`**.                                                                                                                                                    |
| DEC-002 | **`/cn/info`** remains a **legacy alias** until the API host serves `/arclen/info` as primary; clients may fall back.                                                                         |
| DEC-003 | **`/alc/info` is rejected** (CLI short name is `arclen`, not `alc`).                                                                                                                          |
| DEC-004 | Thin **`cn` CLI shim is permanently rejected** for default distribution. Document `arclen` only; do not install a `cn` binary alias unless a future ADR reopens with PATH-collision evidence. |

## Consequences

- Client (`extensions/cli/src/version.ts`) probes `/arclen/info` then `/cn/info`.
- Operators of `api.arclength-continuation.dev` should add `/arclen/info` (and may keep `/cn/info` as alias).
- Docs and installers must not advertise `cn` or `alc` as the product CLI name.

## Done when (server follow-up)

`GET /arclen/info` on the production API returns the same payload shape as today’s `/cn/info`, and monitoring can retire the legacy-only path if desired.
