---
title: HF-5.24 API module notifications to the convention
id: HF-5.24
kind: phase
plan: HF-5
status: done
area: api
model: sonnet
brainstorm: no
priority: P0
owner: task/hf-5-24
branch: plan/hf-5
blocked_by: [HF-5.9]
specs: [ENG-36, ENG-37, ENG-81, ENG-91, ENG-102, ENG-103, ENG-350, ENG-352, ENG-355, ENG-471, ENG-474, ENG-480, ENG-484, ENG-486, ENG-488, ENG-510, ENG-517, ENG-567, ENG-569, ENG-571]
created: 2026-10-31
updated: "2026-10-31"
order: 24
started: "2026-10-31"
finished: "2026-10-31"
minutes: 14
---

# HF-5.24 API module notifications to the convention

Plan: [HF-5](./plan)

## Goal

The notifications module follows the one module convention (plan D7, D8) and its review findings are
fixed, with the OpenAPI contract unchanged.

## Spec

D7..D9 of the plan; ENG-350, ENG-352, ENG-355, ENG-471, ENG-473, ENG-481, ENG-567, ENG-571 as
HF-5.1 wrote them; the module's product rules stay as they are.

## Files owned

- Modify: `module/notifications/**`, `internal/app/push_gate.go` (moves out); its own line(s) in `internal/app/modules.go` (shared list, minimal edit, D10); its adapter file
  `internal/app/adapters_<this module>.go`; its debt file `apps/api/tools/checkstructure/tabledebt/<module>.txt` (delete it).
- Create: new `*_reads.go` / `*_writes.go` files in provider modules for the reads this module stops
  doing on their tables (D9.4); existing files of other modules are not edited.

## Steps

1. Read `module/matches` (the reference after HF-5.9) and `pnpm gen api:module --help`; follow D9
   steps 1..6 in order.
2. Findings of this module (review 2026-10-31):
   - `internal/app/push_gate.go` holds the NTF quiet rules and per-type validity: move into
     `notifications/biz`, leaving an adapter that only reads providers.
   - `notifications/model/events_in.go:8-18` re-declared topic strings: if HF-5.6 left any, import the
     owners' port constants (ENG-91).
   - `marketing` sub-folder keeps the layers (ENG-350); campaign pacing uses a local mutex
     (`campaign_send.go:208`): pace through the queue (delayed jobs) so N workers do not send N times
     faster.

## Acceptance

- [ ] Constructor `New(d, Providers{…})` (or `New(d)`), D8 shape, one operation per file,
      `routes.go`, wire structs only in `transport/http`.
- [ ] No local copy of `output` / `wrap` / `member` / `first` / `publish`.
- [ ] `tools/checkstructure/tabledebt/<module>.txt` of this module is deleted.
- [ ] `diff` of the contract before / after is empty (D9.1).

## Gates

- [ ] `pnpm gates:api`; no tests. Before done: `git merge plan/hf-5`, run it again.

## Notes

- From HF-5.6: notifications OnSuperLiked counts the pair in the cache before enqueueing, so a retry after a failed enqueue skips the push: count after a successful enqueue (or make it idempotent). (from HF-5.6)

## Log

- 2026-10-31 todo → in-progress (task/hf-5-24)
- 2026-10-31 in-progress → done (task/hf-5-24) in 14m: notifications to the convention: use-case biz, Providers, one op per file, push gate moved to biz, tabledebt deleted (users/photos/admin notifications_reads), campaign sends paced via delayed jobs, super-like counted after enqueue; contract unchanged
