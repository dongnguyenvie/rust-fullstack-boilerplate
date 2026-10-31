---
title: HF-5.25 API module subscriptions to the convention
id: HF-5.25
kind: phase
plan: HF-5
status: done
area: api
model: sonnet
brainstorm: no
priority: P0
owner: task/hf-5-25
branch: plan/hf-5
blocked_by: [HF-5.9]
specs: [ENG-36, ENG-37, ENG-81, ENG-91, ENG-102, ENG-103, ENG-350, ENG-352, ENG-355, ENG-471, ENG-474, ENG-480, ENG-484, ENG-486, ENG-488, ENG-510, ENG-517, ENG-567, ENG-569, ENG-571]
created: 2026-10-31
updated: "2026-10-31"
order: 25
started: "2026-10-31"
finished: "2026-10-31"
minutes: 11
---

# HF-5.25 API module subscriptions to the convention

Plan: [HF-5](./plan)

## Goal

The subscriptions module follows the one module convention (plan D7, D8) and its review findings are
fixed, with the OpenAPI contract unchanged.

## Spec

D7..D9 of the plan; ENG-350, ENG-352, ENG-355, ENG-471, ENG-473, ENG-481, ENG-567, ENG-571 as
HF-5.1 wrote them; the module's product rules stay as they are.

## Files owned

- Modify: `module/subscriptions/**`; its own line(s) in `internal/app/modules.go` (shared list, minimal edit, D10); its adapter file
  `internal/app/adapters_<this module>.go`; its debt file `apps/api/tools/checkstructure/tabledebt/<module>.txt` (delete it).
- Create: new `*_reads.go` / `*_writes.go` files in provider modules for the reads this module stops
  doing on their tables (D9.4); existing files of other modules are not edited.

## Steps

1. Read `module/matches` (the reference after HF-5.9) and `pnpm gen api:module --help`; follow D9
   steps 1..6 in order.
2. Findings of this module (review 2026-10-31):
   - `storage/store.go` 422 lines per D8; `:141` `Save` on full rows can overwrite a concurrent change:
     `Updates` with a map of changed columns or a conditional update.
   - `latePassports` late binding (`internal/app/noop.go`): replace with the Providers boot order or a
     port method; delete `noop.go` if empty (ENG-570).
   - `entitlements.go:56` plan cache: invalidate through the cache on change (works across replicas
     with the Redis cache).

## Acceptance

- [ ] Constructor `New(d, Providers{…})` (or `New(d)`), D8 shape, one operation per file,
      `routes.go`, wire structs only in `transport/http`.
- [ ] No local copy of `output` / `wrap` / `member` / `first` / `publish`.
- [ ] `tools/checkstructure/tabledebt/<module>.txt` of this module is deleted.
- [ ] `diff` of the contract before / after is empty (D9.1).

## Gates

- [ ] `pnpm gates:api`; no tests. Before done: `git merge plan/hf-5`, run it again.

## Notes

- From HF-5.13: nothing calls subscriptions PaidUserIDs / PaidUsers() any more (users uses the new users_reads PaidAmong); delete them. (from HF-5.13)

- Plan cache (`entitlements.go`): it already invalidates through the cache component (`cache.Delete` after commit), so it works across replicas with the Redis cache; no change. A `PlanOf` that read before a commit can still set a stale value for up to the 5 min TTL (not fixed).
- `users.is_active` is mapped by no model and written by nothing (always true), so the referral `usable` check no longer reads it.
- Revenue and ACTIVE_SUBSCRIPTIONS leave demo members out through `DemoMembers` (users) with the ids passed as an exclusion list, so no read of `users` remains.
- repo-skills: none.

## Log

- 2026-10-31 todo → in-progress (task/hf-5-25)
- 2026-10-31 in-progress → done (task/hf-5-25) in 11m: subscriptions on the convention: Providers + late holder (noop.go gone), one file per operation, wire structs in transport, store split, UpdateTransaction by column map, debt file deleted, contract identical
