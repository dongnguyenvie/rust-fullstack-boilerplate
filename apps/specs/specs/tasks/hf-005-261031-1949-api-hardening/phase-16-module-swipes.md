---
title: HF-5.16 API module swipes to the convention
id: HF-5.16
kind: phase
plan: HF-5
status: done
area: api
model: sonnet
brainstorm: no
priority: P0
owner: task/hf-5-16
branch: plan/hf-5
blocked_by: [HF-5.9]
specs: [ENG-36, ENG-37, ENG-81, ENG-91, ENG-102, ENG-103, ENG-350, ENG-352, ENG-355, ENG-471, ENG-474, ENG-480, ENG-484, ENG-486, ENG-488, ENG-510, ENG-517, ENG-567, ENG-569, ENG-571]
created: 2026-10-31
updated: "2026-10-31"
order: 16
started: "2026-10-31"
finished: "2026-10-31"
minutes: 9
---

# HF-5.16 API module swipes to the convention

Plan: [HF-5](./plan)

## Goal

The swipes module follows the one module convention (plan D7, D8) and its review findings are
fixed, with the OpenAPI contract unchanged.

## Spec

D7..D9 of the plan; ENG-350, ENG-352, ENG-355, ENG-471, ENG-473, ENG-481, ENG-567, ENG-571 as
HF-5.1 wrote them; the module's product rules stay as they are.

## Files owned

- Modify: `module/swipes/**`; its own line(s) in `internal/app/modules.go` (shared list, minimal edit, D10); its adapter file
  `internal/app/adapters_<this module>.go`; its debt file `apps/api/tools/checkstructure/tabledebt/<module>.txt` (delete it).
- Create: new `*_reads.go` / `*_writes.go` files in provider modules for the reads this module stops
  doing on their tables (D9.4); existing files of other modules are not edited.

## Steps

1. Read `module/matches` (the reference after HF-5.9) and `pnpm gen api:module --help`; follow D9
   steps 1..6 in order.
2. Findings of this module (review 2026-10-31):
   - `storage/store.go:167` `Swiped` loads every swipe a user ever made into a NOT-IN array: an
     anti-join or a bounded window; keep the advisory lock and allowance counting (DIS-38, DIS-52).
   - Wire structs with huma tags in `biz/swipe.go:17-40` → transport.
   - Keep HF-5.2's transaction changes.

## Acceptance

- [ ] Constructor `New(d, Providers{…})` (or `New(d)`), D8 shape, one operation per file,
      `routes.go`, wire structs only in `transport/http`.
- [ ] No local copy of `output` / `wrap` / `member` / `first` / `publish`.
- [ ] `tools/checkstructure/tabledebt/<module>.txt` of this module is deleted.
- [ ] `diff` of the contract before / after is empty (D9.1).

## Gates

- [ ] `pnpm gates:api`; no tests. Before done: `git merge plan/hf-5`, run it again.

## Notes

## Log

- 2026-10-31 todo → in-progress (task/hf-5-16)
- 2026-10-31 in-progress → done (task/hf-5-16) in 9m: swipes to the D7/D8 convention (Providers + provide(), use-case structs, routes/schemas/one file per operation, wire structs in transport/http); users/photos/matches expose swipes_reads.go (SwipesReads, ApprovedCounts, MatchedAmong) so tabledebt/swipes.txt is deleted; Swiped is a bounded window (model.DeckExcludeCap 5000 most recent), the true anti-join belongs to discovery's HF-5.15 query; sentLikes now filters ACTIVE/matched in Go after the 500-row cap; admin SWIPES metric drops demo swipers through DemoAmong; contract diff empty
