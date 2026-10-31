---
title: "HF-5.15 API module discovery to the convention, deck query and exclusions"
id: HF-5.15
kind: phase
plan: HF-5
status: in-progress
area: api
model: opus
brainstorm: no
priority: P0
owner: task/hf-5-15
branch: plan/hf-5
blocked_by: [HF-5.9]
specs: [ENG-36, ENG-37, ENG-81, ENG-91, ENG-102, ENG-103, ENG-350, ENG-352, ENG-355, ENG-471, ENG-474, ENG-480, ENG-484, ENG-486, ENG-488, ENG-510, ENG-517, ENG-567, ENG-569, ENG-571]
created: 2026-10-31
updated: "2026-10-31"
order: 15
started: "2026-10-31"
started_at: "2026-10-31T14:14:37.396Z"
---

# HF-5.15 API module discovery to the convention, deck query and exclusions

Plan: [HF-5](./plan)

## Goal

The discovery module follows the one module convention (plan D7, D8) and its review findings are
fixed, with the OpenAPI contract unchanged.

## Spec

D7..D9 of the plan; ENG-350, ENG-352, ENG-355, ENG-471, ENG-473, ENG-481, ENG-567, ENG-571 as
HF-5.1 wrote them; the module's product rules stay as they are.

## Files owned

- Modify: `module/discovery/**`; its own line(s) in `internal/app/modules.go` (shared list, minimal edit, D10); its adapter file
  `internal/app/adapters_<this module>.go`; its debt file `apps/api/tools/checkstructure/tabledebt/<module>.txt` (delete it).
- Create: new `*_reads.go` / `*_writes.go` files in provider modules for the reads this module stops
  doing on their tables (D9.4); existing files of other modules are not edited.

## Steps

1. Read `module/matches` (the reference after HF-5.9) and `pnpm gen api:module --help`; follow D9
   steps 1..6 in order.
2. Findings of this module (review 2026-10-31):
   - Deck is limited by its own query: ~80 rps at any concurrency, p50 5.8 s at c=500,
     `storage/deck_query.go:237` ranks and sorts every candidate in range. Cut the candidate set first
     (bounded pre-filter by geo cell / last active / limit), then rank; measure one deck query with
     `EXPLAIN ANALYZE` on the seeded demo data before and after, write both plans' timing in *Notes*.
   - `storage/store.go:143` `IncognitoHidden` returns every incognito profile; `biz/incognito.go:38` calls
     `Entitlements.Has` per id on every deck: one batch entitlement call or SQL anti-join through a
     provider port.
   - `storage/store.go:150` reads `profiles`, `swipes`, `photos`, `passports`, `entitlements`: per D9.4
     through providers' batch reads (keep the deck one query where possible by asking providers for
     SQL-free id sets, or record a decide if the deck must stay one SQL across tables — an explicit,
     documented read model owned by discovery is acceptable when recorded).
   - `biz/deck.go:112` `serve` 143 lines: split.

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

- 2026-10-31 todo → in-progress (task/hf-5-15)
