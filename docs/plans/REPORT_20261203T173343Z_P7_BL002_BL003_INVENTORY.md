# REPORT — P7 / BL-002 / BL-003 inventory (no marketplace ID change)

| Field      | Value                                                   |
| :--------- | :------------------------------------------------------ |
| Report ID  | `REPORT_20261203T173343Z_P7_BL002_BL003_INVENTORY`      |
| Written at | `2026-12-03T17:33:43Z`                                  |
| Scope      | Inventory + classification only for IDE marketplace IDs |

## P7 residue classes

| ID   | Class                                                              | Finding                                                      | Recommended next step                                                     |
| :--- | :----------------------------------------------------------------- | :----------------------------------------------------------- | :------------------------------------------------------------------------ |
| P7-A | Docs prose / cookbook titles still say “Continue”                  | Widespread in `docs/**/*.mdx`                                | Batch rewrite pass after INSTALL_CLONE URLs (partially done this session) |
| P7-B | npm / package scope `@continuedev/*` in docs + transitive packages | Product CLI package is already `@arclength-continuation/cli` | Publish npm packages; scrub remaining `@continuedev` install snippets     |
| P7-C | IntelliJ `com.github.continuedev…` / plugin.xml                    | High blast radius marketplace identity                       | **Do not change** without explicit IDE ID plan + store listing OK         |
| P7-D | VS Code extension id / publisher strings                           | Same blast radius as P7-C                                    | Same gate as P7-C                                                         |
| P7-E | Screenshots / chrome vs PRODUCT_IDENTITY                           | See BL-002                                                   | Archive Continue chrome; shoot Arclength chrome                           |

## BL-002 — Continue-branded media (sample)

Paths under `docs/images/` whose basenames still encode Continue chrome (non-exhaustive):

- `docs/images/continue-screenshot.png` / `continue-screenshot2.png`
- `docs/images/continue-console.png` (+ hashed duplicates)
- `docs/images/configure-continue.png` (+ hashed duplicates)
- `docs/images/ask-continue.png` (+ hashed duplicates)
- `docs/images/continue-settings-card-layout.png`
- `docs/images/continue-social-card.png`
- `docs/images/mistral-x-continue.png` (+ hashed duplicates)

Done looks like: each above either replaced with Arclength chrome matching `docs/PRODUCT_IDENTITY.md`, or moved under `media/_stash/` with a provenance note.

## BL-003 — Docs image hash dedup

Scan of `docs/images/**` on `2026-12-03T17:33:43Z`:

| Metric                                     | Value                      |
| :----------------------------------------- | :------------------------- |
| Image files                                | 243                        |
| Duplicate SHA-256 groups (identical bytes) | **57**                     |
| Worst fan-out observed                     | 6 copies of the same bytes |

Pattern: Mintlify/export trees keep the same asset under `docs/images/`, `docs/images/assets/images/`, `docs/images/hub/**/assets/images/`, and content-hashed sibling names.

Done looks like: one canonical path per hash, references updated, duplicates removed with a short provenance note in this report’s successor.

## Negative scope this session

- No IntelliJ/VS Code marketplace ID renames
- No mass deletion of duplicate images (needs reference rewrite pass)
- No Ideogram UI generation (IDEAL-IDEOGRAM remains human-gated)
- No deletion of `~/code/research/_retired/arclengthcontinuation-*` (RETIRED-TREE)
