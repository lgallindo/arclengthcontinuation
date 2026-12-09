# NOTE — SPDX readiness + README identity proposal

| Campo      | Valor                  |
| :--------- | :--------------------- |
| Escrito em | `2026-12-09T14:24:00Z` |

## SPDX — ELI10 → technical

A license is a rule about how others may use the code. A big `LICENSE` file covers the whole tree, but different files can come from different places (upstream Apache-2.0 Continue vs new GPL-3.0-or-later Arclength code). **SPDX** is a short, machine-readable tag you put at the top of a file so scanners and humans know that file’s license without guessing.

Example:

```text
// SPDX-License-Identifier: GPL-3.0-or-later
```

or for retained upstream:

```text
// SPDX-License-Identifier: Apache-2.0
```

Technically, SPDX is an open standard (ISO/IEC 5962) of license identifiers and a document format (SBOM). In this repo we care about **file-level identifiers** plus NOTICE files. Getting ready means: (1) inventory every tracked source file; (2) classify upstream-vs-fork origin; (3) add/fix headers; (4) ensure `LICENSE` + `LICENSE-COPYLEFT.md` + NOTICE match; (5) run a scanner (e.g. `reuse lint` or GitHub license CI) until clean; (6) only then publish packages. Some files already carry `GPL-3.0-or-later` headers (e.g. embedded web search). README on main correctly says a full audit is still required before public package release.

## README identity proposal (public main)

| Issue                               | Proposal                                                                   |
| :---------------------------------- | :------------------------------------------------------------------------- |
| Two banners in first viewport       | Keep only `media/github-readme.png` hero                                   |
| “Fork of Continue” as lead          | Lead with Arclength orchestration/HITL/Ramal; Continue one-line provenance |
| Continuity-era build story          | Short status: public vs integration repos; link PRODUCT_IDENTITY           |
| Badge noise                         | Paper/Ink-friendly badges; GPL + Apache as now but quieter                 |
| `continue-sdk` naming in Components | List as “TypeScript SDK (upstream lineage)” until rename                   |

Apply on **public** repo only after hygiene gate; draft on integration first.
