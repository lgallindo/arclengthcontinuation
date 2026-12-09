# PLAN — Two-repo release, opt-in poller, Orca R2, Atomic Prompt orchestration

| Campo         | Valor                                                                     |
| :------------ | :------------------------------------------------------------------------ |
| Plano ID      | `PLAN_20261209T141900Z_TWO_REPO_RELEASE_POLLER_ORCA_ATOMIC`               |
| Escrito em    | `2026-12-09T14:19:00Z`                                                    |
| Status        | Ativo — LFS removed; integration tip `120b9d0bc`; Ramal identity CTA+Task |
| Prioridade    | P0                                                                        |
| Atualizado em | `2026-12-09T17:30:00Z`                                                    |

## 0 — Two repositories (memorize)

**Public (cleared):** `https://github.com/lgallindo/arclengthcontinuation`  
Contains only material ready for the open public. No sausage, no dirty integration WIP, no operator-only paths.

**Development / integration (separate git REPO, not only branch/worktree):**  
Create and use a distinct remote/repo (proposed name: `lgallindo/arclengthcontinuation-integration` — private or restricted). All day-to-day coding, Ramal slice WIP, VPS validation trees, and agent sausage land here first. Promote to public via explicit hygiene + release gate.

Same logic for Ramal (§6): public `lgallindo/ramal` vs proposed `lgallindo/ramal-integration`.

Cursor rule: `.cursor/rules/two-repo-public-vs-integration.mdc` (TWO-REPO-001).

## AS-IS vs TO-BE (release topology)

| Area          | AS-IS                                           | TO-BE                                                                      |
| :------------ | :---------------------------------------------- | :------------------------------------------------------------------------- |
| Arclength Git | One public repo; WIP on `recovery/select-stash` | Public = cleared; Integration repo = daily SoT                             |
| Ramal Git     | One public + Gitea; dirty main                  | Public = cleared; Integration repo = daily SoT                             |
| Polling       | Cursor always-on rules → OOM                    | Opt-in external poller; main chat never blocks on listen                   |
| Orca          | Conceptual PLAN R2                              | SPEC + CLI + `/` commands + public tutorial + E2E                          |
| Orchestration | Ad-hoc agent prose                              | Deterministic Atomic Prompt workflow (NONTRIVIAL-\*) as programmable steps |

## 1 — README visual identity (proposal only until public cut)

Current public/main README still reads “fork of Continue” with dual banners and Continuity-era build narrative. Align with `docs/PRODUCT_IDENTITY.md`:

| Change       | Proposal                                                                                         |
| :----------- | :----------------------------------------------------------------------------------------------- |
| Hero         | Single full-bleed `media/github-readme.png` only (drop second banner from first viewport)        |
| Tagline      | Lead with orchestration + HITL + Ramal; Continue as one-line provenance footer                   |
| Color/chrome | Paper `#E8E2D6` / Ink `#2C2A28` badges; Oxide/Sage accents only                                  |
| Status block | Two-repo note + link to integration (if public-visible) or “development happens off public main” |
| Components   | Emphasize `arclen` CLI + Ramal; demote SDK “continue-sdk” naming in prose                        |

Do **not** restyle lgallindo.github.io with product identity (SITE-003).

## 2 — SPDX (see also SPEC appendix)

File-level `SPDX-License-Identifier` comments declare per-file license. Upstream Apache-2.0 vs fork GPL-3.0-or-later must be audited before public package release. README already flags this gap.

## 3 — Ramal sync + 1-minute poll + drop box

- Publish this plan + ask Ramal-code agent to sync.
- External poller (not Cursor heap): interval **60s**, writes JSONL to drop box.
- Drop box paths (Dropbox desktop app **not** present on host):
  - Local: `arclength-continuation/.local/ramal-dropbox/`
  - Durable: `/mnt/d/code/_archives/arclength-ramal-dropbox/`
- Forward path: deterministic classifier → optional one-shot LLM → `forwarded/` + despacho/snippet for main conversation.

## 5 — Poll architecture (AI-SDLC + TDD)

See `docs/specs/SPEC_20261209T142000Z_ARCLEN_RAMAL_OPTIN_POLLER.md`.

## 6 — Ramal two-repo

Mirror TWO-REPO-001 for Ramal; public stays clean; integration carries peers/worker/docs WIP.

## 7–9 — Orca + Atomic Prompt

- Tutorial draft: `docs/tutorials/TUTORIAL_20261209T142100Z_ARCLENGTH_IN_ORCA.md`
- SPEC R2: `docs/specs/SPEC_20261209T142200Z_ARC_ORCA_R2_CONTROL_PLANE.md`
- Atomic Prompt orchestration: `docs/specs/SPEC_20261209T142300Z_ATOMIC_PROMPT_ORCHESTRATION.md`

## Open items (COMM-OPEN)

| ID             | What                                                              | Why open                                                                                                                                                         | Done looks like                                                 |
| :------------- | :---------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------- |
| TWO-REPO-ALC   | Create GitHub `arclengthcontinuation-integration` and migrate WIP | **Mostly done:** private repo + remote exist; de-LFS tip `120b9d0bc` on `integration/recovery/select-stash`. Still open: day-to-day habit + public promote gate. | Daily commits push to integration; public only via release gate |
| TWO-REPO-RAMAL | Create `ramal-integration`                                        | **Repo exists**; identity tip `2c2be5e` on `integration/main`. Still open: remaining Cargo/vision WIP migrate habit + public promote gate                        | Symmetric remotes + documented promote path                     |
| ARC-POLL-IMPL  | Implement opt-in poller + tests                                   | CLI `arclen ramal poll` + `/ramal` + router tests landed locally; VPS E2E + one-shot LLM forward still open                                                      | VPS vitest+E2E green; default off; forwards in `forwarded/`     |
| ARC-ORCA-R2    | Orca control plane CLI + `/` + tutorial E2E                       | CLI + `/orca` stub landed; remote host + tutorial E2E still open                                                                                                 | SPEC acceptance + tutorial E2E pass                             |
| ATOMIC-WF      | Programmable NONTRIVIAL workflow in orchestrator                  | `arclen orch order` + diamond fixture + vitest landed; full NONTRIVIAL results table / golden E2E still thin                                                     | JSON schema + runner tests + one golden prompt                  |
| SPDX-AUDIT     | File-level SPDX/notice audit                                      | Gate script + must-have slice green; ~2.3k text files still missing headers; NOTICE/full promote still open                                                      | Audit report + headers consistent; public release unblocked     |
| README-ID      | Apply identity proposal on public main                            | Working-tree README already single-hero + PRODUCT_IDENTITY link; **public `main` promote** still gated                                                           | Public README matches PRODUCT_IDENTITY first viewport           |
| DROPBOX-APP    | Optional sync to Dropbox.com folder                               | App absent (`Test-Path Dropbox` = False); D: archive drop box is the interim backup                                                                              | Operator installs Dropbox or keeps D: archive as backup         |
| RAMAL-ID-IMPL  | Apply `ramal/docs/PRODUCT_IDENTITY.md` in Ramal tree              | **Closed** — `2c2be5e` on `ramal-integration` main; ack `ramal-product-identity-ack.md` (optional PNG hero still backlog, not blocking)                          | Tokens in CSS; README links identity; tip SHA on integration    |

## Related artifacts

- Prior site: `SITE_20261204T232500Z_ARCLENGTH_RAMAL_ORCHESTRATION_ARCHITECTURE.md`
- Prior strategy: `PLAN_20261204T223000Z_ARCLENGTH_RAMAL_ORCA_STRATEGY.md`
- Session learn: ARC-VPS-001 + 5m poll (now superseded for Cursor by opt-in external 1m poller)
