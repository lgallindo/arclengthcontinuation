# SPEC: opt-in Arclength Ramal poller (off main conversation)

## Intent

Move all Ramal presence/inbox effort out of the main Cursor/Arclength conversation heap. Polling is **opt-in**, runs in a separate process, handles results **deterministically**, and may forward a compact packet to a **one-shot** LLM that only produces content for the main conversation (including raw poll excerpts).

## Boundaries

- Default **off** (omit / blank env / no `/ramal poll on` = no poller).
- Must not `ramal listen` inside the main agent event loop.
- Must not grow the main transcript with every empty poll.
- Does not replace Ramal central; it is a client of `/health`, register, heartbeat, listen/SSE.
- One-shot LLM is optional and fail-closed to “queue for human” if the model call fails.
- Interval for federation sync with Ramal-code agent: **60 seconds** when enabled (operator override allowed).

## Acceptance

1. CLI: `arclen ramal poll --interval 60 --id <ramal> [--once] [--forward]` starts/stops without attaching to TUI heap.
2. In-session: `/ramal poll on|off|status` toggles the same external worker.
3. Env: `ARCLEN_RAMAL_POLL=1` opt-in; unset/`""`/`" "` = off (DEGRADE-001).
4. Each tick writes `poll/<utc>.json` to the drop box with health, delivered envelopes, errors.
5. Deterministic router classifies each envelope: `ignore` | `ack` | `forward_oneshot` | `escalate_human`.
6. `forward_oneshot` invokes a one-shot LLM with raw JSON + router reason; output lands in `forwarded/<utc>.md` and a short despacho/snippet path for the main chat.
7. Unit tests cover router classification and env degrade; E2E covers `--once` against mock central.
8. VPS validates the slice (ARC-VPS-001).

## AS-IS vs TO-BE

| AS-IS                                     | TO-BE                                                       |
| :---------------------------------------- | :---------------------------------------------------------- |
| Cursor rules force listen every turn + 5m | Main chat never listens; external poller only when opted in |
| Results mixed into agent context          | JSONL drop box + optional one-shot summary                  |

## TDD plan

1. Red: `ramalPollRouter.test.ts` — empty inbox → ignore; P0 → escalate; info → forward_oneshot.
2. Red: `getRamalPollEnabled()` — unset/blank false; `1`/`true` true.
3. Green: implement router + env helper.
4. E2E: `e2e/ramal-poll-once.sh` with mock central.

## Implementation map

| Piece             | Path                                                                                 |
| :---------------- | :----------------------------------------------------------------------------------- |
| Router            | `extensions/cli/src/util/ramalPollRouter.ts`                                         |
| Worker            | `extensions/cli/src/commands/ramalPoll.ts`                                           |
| CLI               | `arclen ramal poll` + `/ramal poll`                                                  |
| Drop box          | `.local/ramal-dropbox/` + `/mnt/d/code/_archives/arclength-ramal-dropbox/`           |
| External launcher | `.local/scripts/arclen_ramal_poll_1m.sh` (gitignored) / operator copy under archives |
