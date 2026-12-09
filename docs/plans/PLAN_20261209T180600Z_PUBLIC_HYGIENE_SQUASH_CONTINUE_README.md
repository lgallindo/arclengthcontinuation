# PLAN — Public hygiene, squash, Continue residue, README

| Campo      | Valor                                                         |
| :--------- | :------------------------------------------------------------ |
| Plano ID   | `PLAN_20261209T180600Z_PUBLIC_HYGIENE_SQUASH_CONTINUE_README` |
| Escrito em | `2026-12-09T18:06:00Z`                                        |
| Status     | Em execução                                                   |

## 1 — Sausage on `recovery/select-stash`

Tracked tip still carries operator/internal material unsuitable for a public tip:

| ID      | Classe                      | Exemplos                                                   | Destino                                    |
| :------ | :-------------------------- | :--------------------------------------------------------- | :----------------------------------------- |
| SAU-001 | Agent bus / minutiae        | `docs/plans/AGENT_BUS.jsonl`, CONV/LEDGER minutiae         | Integration only / `.local`                |
| SAU-002 | Media stash                 | `media/_stash/**` (~6 MiB)                                 | Integration or delete from public tip      |
| SAU-003 | Continue chrome docs images | Large `docs/images/**` (~212 MiB)                          | Archive off public; keep few product shots |
| SAU-004 | History-only monsters       | Past `.gradle-home`, `ideaIC`, giant ONNX (de-LFS history) | Squash kills history weight                |
| SAU-005 | Cursor rules / SPECs ops    | `.cursor/rules/*`, many `NOTE_/PLAN_`                      | Keep SHORT public subset                   |

**Done looks like:** public tip has no AGENT_BUS, no `media/_stash`, no Continue-chrome screenshot dumps; history is one commit after verified backup.

## 2 — Continue references — removal plan

| ID       | Classe                                                  | Action                                                              |
| :------- | :------------------------------------------------------ | :------------------------------------------------------------------ |
| CONT-001 | User-facing prose (`docs/**/*.mdx`, issue templates)    | Rewrite to Arclength; Continue only in Attribution                  |
| CONT-002 | `@continuedev/*` package names in docs install snippets | Point at `@arclength-continuation/*` or path deps                   |
| CONT-003 | Path `packages/continue-sdk`                            | Rename later (`packages/sdk`); README already demotes name          |
| CONT-004 | IntelliJ `com.github.continuedev…`                      | **Do not change** without marketplace plan (P7-C)                   |
| CONT-005 | `/cn/info` + `cn` CLI                                   | Keep legacy alias; primary `/arclen/info` + `arclen` (ADR 20261203) |
| CONT-006 | Screenshots BL-002                                      | Replace or drop from public tip                                     |
| CONT-007 | `CONTINUE_USE_BEDROCK` env                              | Alias `ARCLEN_USE_BEDROCK` then deprecate                           |

## 3 — Upstream `continuedev/continue:main` — what to bring

Upstream is pushing Hub/docs/deprecation of classic OSS IDE flows (login retired; Hub-centric changelog). For Arclength:

| Bring                                                                         | Skip                                                |
| :---------------------------------------------------------------------------- | :-------------------------------------------------- |
| Security / crash fixes in core adapters (OpenAI-compat, tool-call edge cases) | Hub login, Hub slug defaults, marketplace banners   |
| Explicit model defs in config (no Hub slugs) — already aligned with LiteLLM   | Continue branding / docs site                       |
| JetBrains freeze/JCEF hardening if still on our fork base                     | Full merge of `main` (high conflict, wrong product) |

Prefer **cherry-pick / port patches** after squash baseline, not merge upstream `main`.

## 4 — Backup

Verified: `/mnt/d/code/_archives/arclengthcontinuation-full-backup-20261209T180251Z/` (`git bundle --all`, ~1.8 GiB, sha256 sidecar, REFS/MANIFEST).

## 5 — Squash

After backup: orphan single commit of a **hygiene-trimmed** tree on `recovery/select-stash`, push with `--force-with-lease` to `integration` + `origin` (operator-authorized rewrite).
