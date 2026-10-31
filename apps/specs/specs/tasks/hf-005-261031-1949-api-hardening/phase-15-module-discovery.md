---
title: "HF-5.15 API module discovery to the convention, deck query and exclusions"
id: HF-5.15
kind: phase
plan: HF-5
status: done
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
finished: "2026-10-31"
minutes: 30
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

- Shipped: `module/discovery` in the D8 shape (`New(d, Providers{…})`, use-case structs, `routes.go`,
  `schemas.go`, one file per operation, wire structs only in `transport/http`, `common/httpx`); its
  storage reads only `boosts` and `top_picks`; `tabledebt/discovery.txt` deleted; contract `diff`
  empty. Decision recorded in the plan (*Decisions*, HF-5.15).
- Provider reads (new files only): `users` (`discovery_reads.go`, `port/`, `storage/`: viewer,
  nearest-first candidate scan, listed, recently active), `profiles` (`biz/`, `port/`, `storage/`:
  settings + profile per id), `photos` (`biz/`, `port/`, `storage/`: approved count + main photo
  per id), `subscriptions` (`biz/`, `storage/`: `HoldersOf` a feature for a set), `swipes` (`port/`,
  `storage/`: likes received; module-root `DeckLikers()` because `Deck()` returns only the
  exclusion interface). users passes `m.store` (after merging HF-5.13); profiles and photos keep
  their store behind `biz.Store`, so their module-root file asserts it to the reads interface:
  HF-5.14 and HF-5.18 replace that with their `Module.store` field.
- Measured on a throwaway Postgres 16 (`go-ts-hf5-15-pg`, removed) with synthetic demo data in the
  shape of `cmd/seed/demo.go` (the real demo seed needs S3 and randomuser.me): 20 000 members in
  HCMC and Hanoi, 2–4 approved photos each, 1 500 paid, 300 passports, 40 running Boosts; viewer a
  man in HCMC, 80 km, 23–35, 60 likers (8 super), 300 swiped. Before: the deck SQL ranked and sorted
  2 901 candidates for a 15-row page, `EXPLAIN ANALYZE` 74 ms warm (107 ms cold), and incognito read
  612 profiles and called `Entitlements.Has` once each. After: the bounded scan (one recency bucket,
  88 rows) `EXPLAIN ANALYZE` 9–10 ms (bitmap scan on `users_lat_lng_idx`, passports branch by key);
  a whole 10-card deck request 11 ms in 9 queries, a 40-card one 31–44 ms in 13. The first 40 cards
  are identical to the old SQL's order and the Top Picks set has the same ids and scores.
- Top Picks still scores every candidate of rung 0 (exact DIS-121), now in 1 000-row pages: ~0.4 s
  for that viewer against 87 ms for the old single SQL; it runs in the daily batch and once a day on
  demand. HF-5.29's benchmark can decide whether it needs a bound.
- `internal/app/modules.go`: the discovery entry and the `discoveryport` import line; no adapter
  file was needed (every provider is built before discovery).
- repo-skills: `pnpm task decide` writes `plan.md` in the worker's worktree and says "commit plan.md
  on plan/hf-5"; a coordinated worker never touches the plan branch, so it is committed here.

## Log

- 2026-10-31 todo → in-progress (task/hf-5-15)
- 2026-10-31 in-progress → done (task/hf-5-15) in 30m: discovery in the D8 shape (New(d, Providers), one file per operation, wire in transport/http), debt file deleted, contract identical; deck reads users/profiles/photos/subscriptions/swipes through new batch reads, bounded nearest-first scan ranked in Go (same order as the old SQL; deck query 74 ms -> 9-10 ms), incognito one batch HoldersOf call
