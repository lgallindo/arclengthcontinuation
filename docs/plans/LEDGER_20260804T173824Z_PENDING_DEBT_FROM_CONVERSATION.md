# Ledger — pending / plans / proposals / debt / warnings

| Field        | Value                                                                                                                              |
| :----------- | :--------------------------------------------------------------------------------------------------------------------------------- |
| Ledger ID    | `LEDGER_20260804T173824Z_PENDING_DEBT_FROM_CONVERSATION`                                                                           |
| Derived from | [`CONVERSATION_20260804T173824Z_REBRAND_P6_CLOSEOUT_MINUTIAE.md`](./CONVERSATION_20260804T173824Z_REBRAND_P6_CLOSEOUT_MINUTIAE.md) |
| Written at   | `2026-08-04T17:40:48Z`                                                                                                             |
| Updated at   | `2026-12-03T17:33:43Z`                                                                                                             |
| Rule         | COMM-OPEN: each open row explains what / why open / done-looks-like                                                                |

## Open items

| ID             | What                                                                                                                                               | Why open                                                                                                     | Done looks like                                                                                                                              | Source demands        |
| :------------- | :------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------- |
| P7             | Continue brand residue: docs/cookbooks prose, IntelliJ `continuedev` IDs, `@continuedev` packages, Continue chrome screenshots vs PRODUCT_IDENTITY | Docs URL installers retargeted; prose/IDE IDs/screenshots still Continue-shaped; marketplace ID change gated | Arclength-first UX; Continue only as explicit upstream attribution; screenshots match identity or archived; IDE ID plan agreed before change | D24, D30, D42         |
| P8-C-AMBIG     | Remaining docs “view source / file an issue” URLs still on `continuedev/continue` (~29 AMBIGUOUS rows)                                             | INSTALL_CLONE retarget done; support/source policy for fork not decided                                      | Support + blob links prefer `lgallindo/arclengthcontinuation` where they describe this product; Continue only as cited upstream              | D5, D24, D30, D42     |
| BL-002         | Remaining Continue-branded screenshots/icons (IMG-005)                                                                                             | Inventory written; replacements not shot                                                                     | IMG-005 inventory cleared or archived under media/\_stash with Arclength replacements                                                        | D9, D26               |
| BL-003         | Docs image hash dedup (IMG-006)                                                                                                                    | Inventory: 57 duplicate groups / 243 files; reference rewrite not run                                        | Duplicate image assets consolidated with provenance note                                                                                     | D9                    |
| BL-004-SERVER  | API host must serve canonical `/arclen/info` (client already probes it with `/cn/info` fallback)                                                   | ADR accepted; production alias not verified in this session                                                  | `GET /arclen/info` live with same payload as legacy `/cn/info`                                                                               | Rebrand report BL-004 |
| IDEAL-IDEOGRAM | Human Ideogram 3 batch at true 3:1 / ~4:1 using natural-bg prompts                                                                                 | In-agent used Cursor gen; Ideogram UI never run as final authority                                           | Ideogram exports QA'd and optionally replace banners if superior                                                                             | D17–D19, D26          |
| RETIRED-TREE   | `~/code/research/_retired/arclengthcontinuation-20260731T185646Z` still on disk                                                                    | Retired by move, not deleted                                                                                 | Delete only with explicit path+command authorization, or keep as cold archive                                                                | D41                   |

## Closed since ledger origin

| ID                   | Closed how                                                                       | Evidence                                                                                                                                     |
| :------------------- | :------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------- |
| P8-B                 | Documented intentional portable fakes                                            | [`NOTE_20261203T173343Z_P8B_TIER_B_FIXTURES_INTENTIONAL.md`](./NOTE_20261203T173343Z_P8B_TIER_B_FIXTURES_INTENTIONAL.md)                     |
| P8-C (INSTALL_CLONE) | Retargeted product install/clone/repo cards to `lgallindo/arclengthcontinuation` | `docs/snippets/cli-install.mdx`, overview/guides, CONTRIBUTING, CLI README                                                                   |
| BL-004 (decision)    | Canonical `/arclen/info`; reject `/alc/info`                                     | [`ADR_20261203T173343Z_API_INFO_PATH_AND_CN_SHIM.md`](./ADR_20261203T173343Z_API_INFO_PATH_AND_CN_SHIM.md) + `extensions/cli/src/version.ts` |
| BL-005               | Thin `cn` shim permanently rejected                                              | Same ADR                                                                                                                                     |
| DOC-THIS             | Conversation minutiae + ledger + AGENTS/README index                             | Prior Aug 2026 commit                                                                                                                        |

## Plans / proposals (active references)

| Artifact          | Role                      | Location                                                          |
| :---------------- | :------------------------ | :---------------------------------------------------------------- |
| P6 minutiae       | Closeout board (complete) | `.local/plans/PLAN_20260730T182810Z_P6_DUAL_CHECKOUT_MINUTIAE.md` |
| Ideogram prompts  | Gen prompts + natural bg  | `.local/plans/PLAN_20260730T171608Z_BANNER_PROMPTS_IDEOGRAM-3.md` |
| P7 explainer      | Continue brand debt       | `.local/plans/EXPLAIN_20260731T193500Z_P7_CONTINUE_BRAND.md`      |
| P8 explainer      | Path tiers B/C            | `.local/plans/EXPLAIN_20260731T193500Z_P8_PATH_TIERS.md`          |
| PRODUCT_IDENTITY  | Apps+README identity      | `docs/PRODUCT_IDENTITY.md`                                        |
| CLI name analysis | `arclen` choice           | `.local/plans/ANALYSIS_20260730T140600Z_CLI_NAME_PROPOSALS.md`    |
| API info ADR      | `/arclen/info` + no `cn`  | `docs/plans/ADR_20261203T173343Z_API_INFO_PATH_AND_CN_SHIM.md`    |
| P7 inventory      | BL-002/003 counts         | `docs/plans/REPORT_20261203T173343Z_P7_BL002_BL003_INVENTORY.md`  |

## Technical debt (conversation-derived)

| ID     | Debt                                                                | Severity           | Notes                                          |
| :----- | :------------------------------------------------------------------ | :----------------- | :--------------------------------------------- |
| TD-001 | Continue product naming across docs/IDE                             | High (user-facing) | = P7                                           |
| TD-002 | Remaining AMBIGUOUS upstream URLs in docs                           | Medium             | = P8-C-AMBIG                                   |
| TD-003 | Tier B absolute path fixtures                                       | Low                | **Closed** via intentional-fixture note        |
| TD-004 | Gitignored sausage sprawl under `.local/` and retired tree          | Low/ops            | Intentional; index in `.local` READMEs         |
| TD-005 | `git status --ignored` / large-tree hangs on WSL                    | Medium/ops         | Prefer narrow status; avoid ignored scans      |
| TD-006 | Nested `package.json` inside `.codex-internal` triggers lint-staged | Medium/ops         | Mitigated via `.lintstagedrc.cjs`              |
| TD-007 | Workflows disabled under `.github/workflows.disabled/`              | Medium             | Pre-existing; not re-enabled this conversation |

## Warnings (standing)

| ID       | Warning                                                   | Mitigation                                     |
| :------- | :-------------------------------------------------------- | :--------------------------------------------- |
| WARN-001 | No `--force` / no squash / no autonomous conflict resolve | SAFE-\* rules; mergetool or explicit keep-both |
| WARN-002 | Do not restyle lgallindo.github.io with product identity  | SITE-003 / PRODUCT_IDENTITY scope              |
| WARN-003 | Do not recreate dual foss/research checkouts casually     | Research retired; PROJECT_RULES scope          |
| WARN-004 | Open items without explanation violate COMM-OPEN          | Always-apply Cursor rule                       |

## Closed in original conversation (summary)

CLI rename chain, Tier A paths, LFS banners, D30 crops on select-stash, P6 merge+retire, COMM-OPEN documentation, agent bus usage.
