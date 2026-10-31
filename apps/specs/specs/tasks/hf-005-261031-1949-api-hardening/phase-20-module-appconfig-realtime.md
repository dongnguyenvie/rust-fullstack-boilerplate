---
title: HF-5.20 API modules appconfig and realtime to the convention
id: HF-5.20
kind: phase
plan: HF-5
status: done
area: api
model: haiku
brainstorm: no
priority: P0
owner: task/hf-5-20
branch: plan/hf-5
blocked_by: [HF-5.9, HF-5.8]
specs: [ENG-36, ENG-37, ENG-81, ENG-91, ENG-102, ENG-103, ENG-350, ENG-352, ENG-355, ENG-471, ENG-474, ENG-480, ENG-484, ENG-486, ENG-488, ENG-510, ENG-517, ENG-567, ENG-569, ENG-571]
created: 2026-10-31
updated: "2026-10-31"
order: 20
started: "2026-10-31"
minutes: 8
finished: "2026-10-31"
---

# HF-5.20 API modules appconfig and realtime to the convention

Plan: [HF-5](./plan)

## Goal

The appconfig and realtime module follows the one module convention (plan D7, D8) and its review findings are
fixed, with the OpenAPI contract unchanged.

## Spec

D7..D9 of the plan; ENG-350, ENG-352, ENG-355, ENG-471, ENG-473, ENG-481, ENG-567, ENG-571 as
HF-5.1 wrote them; the module's product rules stay as they are.

## Files owned

- Modify: `module/appconfig/**`, `module/realtime/**`; its own line(s) in `internal/app/modules.go` (shared list, minimal edit, D10); its adapter file
  `internal/app/adapters_<this module>.go`; its debt file `apps/api/tools/checkstructure/tabledebt/<module>.txt` (delete it).
- Create: new `*_reads.go` / `*_writes.go` files in provider modules for the reads this module stops
  doing on their tables (D9.4); existing files of other modules are not edited.

## Steps

1. Read `module/matches` (the reference after HF-5.9) and `pnpm gen api:module --help`; follow D9
   steps 1..6 in order.
2. Findings of this module (review 2026-10-31):
   - realtime constructor variadic `sources ...port.Source` (`module.go:22`): a `Providers` field
     holding the list (D7).
   - `internal/app/modules.go` comment "realtime before matches" and matches editing `/v1/realtime` in
     the OpenAPI at registration: make the realtime operation collect event schemas from its sources so
     module order no longer matters (contract unchanged).

## Acceptance

- [ ] Constructor `New(d, Providers{…})` (or `New(d)`), D8 shape, one operation per file,
      `routes.go`, wire structs only in `transport/http`.
- [ ] No local copy of `output` / `wrap` / `member` / `first` / `publish`.
- [ ] `tools/checkstructure/tabledebt/<module>.txt` of this module is deleted.
- [ ] `diff` of the contract before / after is empty (D9.1).

## Gates

- [ ] `pnpm gates:api`; no tests. Before done: `git merge plan/hf-5`, run it again.

## Notes

- Done: appconfig and realtime follow D7/D8. `appconfig.New(d)` (no providers); biz has one file per use case with its own store interface; `storage/store.go` has `InTx`; transport is `routes.go`, `schemas.go`, one file per operation, `gate.go`; `port.Adapter` implements `Legal`. `realtime.New(d, Providers{Sources})` is checked at boot by `provide` in `internal/app/modules.go`; biz has `CloseSessions` and `Catalog`. No local copy of `output` / `wrap` / `member` / `first` / `publish` in either module. OpenAPI contract identical before and after (199 operations).
- Not done: "module order no longer matters". `matches` (HF-5.9, `module/matches/transport/http/realtime.go` `documentRealtime`) appends its two frames to the `/v1/realtime` 101 oneOf from its own `Register`. Realtime still has to be registered before matches in `modules.go`, and the realtime operation cannot merge them without an edit to matches' files, which this phase does not own. Needs a decision: either matches' port implements `RealtimeEvents()` and its `documentRealtime` call goes (matches phase or a follow-up), or the order stays as a recorded constraint.
- `tools/checkstructure/tabledebt/appconfig.txt` and `realtime.txt` never existed, so nothing to delete.
- realtime has no database, so it has no `storage/` package.
- Gates: `pnpm gates:api` passes before and after merging `plan/hf-5`.

## Log

- 2026-10-31 todo → in-progress (task/hf-5-20)
- 2026-10-31 in-progress → blocked (task/hf-5-20): Module conversion done and gates pass; left: realtime must stay registered before matches because matches appends its frames to the realtime operation from its own file (outside this phase). Decision needed: matches port implements RealtimeEvents (a matches-side change) or keep the order as a recorded constraint.
- 2026-10-31 blocked → done (task/hf-5-20): Module conversion done; the realtime registration-order item moved to HF-5.27 (it needs a matches port change).
