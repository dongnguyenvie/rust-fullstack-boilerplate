---
title: HF-5.12 API module auth to the convention
id: HF-5.12
kind: phase
plan: HF-5
status: done
area: api
model: sonnet
brainstorm: no
priority: P0
owner: task/hf-5-12
branch: plan/hf-5
blocked_by: [HF-5.9, HF-5.7]
specs: [ENG-36, ENG-37, ENG-81, ENG-91, ENG-102, ENG-103, ENG-350, ENG-352, ENG-355, ENG-471, ENG-474, ENG-480, ENG-484, ENG-486, ENG-488, ENG-510, ENG-517, ENG-567, ENG-569, ENG-571]
created: 2026-10-31
updated: "2026-10-31"
order: 12
started: "2026-10-31"
finished: "2026-10-31"
minutes: 11
---

# HF-5.12 API module auth to the convention

Plan: [HF-5](./plan)

## Goal

The auth module follows the one module convention (plan D7, D8) and its review findings are
fixed, with the OpenAPI contract unchanged.

## Spec

D7..D9 of the plan; ENG-350, ENG-352, ENG-355, ENG-471, ENG-473, ENG-481, ENG-567, ENG-571 as
HF-5.1 wrote them; the module's product rules stay as they are.

## Files owned

- Modify: `module/auth/**`; its own line(s) in `internal/app/modules.go` (shared list, minimal edit, D10); its adapter file
  `internal/app/adapters_<this module>.go`; its debt file `apps/api/tools/checkstructure/tabledebt/<module>.txt` (delete it).
- Create: new `*_reads.go` / `*_writes.go` files in provider modules for the reads this module stops
  doing on their tables (D9.4); existing files of other modules are not edited.

## Steps

1. Read `module/matches` (the reference after HF-5.9) and `pnpm gen api:module --help`; follow D9
   steps 1..6 in order.
2. Findings of this module (review 2026-10-31):
   - Constructor today: `Providers` struct (`module.go:22`); keep the style, check field names match D7.
   - Dual table ownership with users: `auth/model` and `users/model` both map `users`, `sessions`,
     `identities`, `consents`. Decide the owner of each by who writes it (auth: sessions, identities;
     users: users; consents: whoever writes acceptance) and record it with `pnpm task decide HF-5 "…"`
     before code; auth drops its mapping of the tables it does not own and reads them through users'
     port (new `users/{biz,storage,port}/auth_reads.go`, D9.4).
   - `transport/http/http.go` (426 lines) splits into one file per operation.
   - Keep HF-5.7's security changes intact.

## Acceptance

- [ ] Constructor `New(d, Providers{…})` (or `New(d)`), D8 shape, one operation per file,
      `routes.go`, wire structs only in `transport/http`.
- [ ] No local copy of `output` / `wrap` / `member` / `first` / `publish`.
- [ ] `tools/checkstructure/tabledebt/<module>.txt` of this module is deleted.
- [ ] `diff` of the contract before / after is empty (D9.1).

## Gates

- [ ] `pnpm gates:api`; no tests. Before done: `git merge plan/hf-5`, run it again.

## Notes

- From HF-5.3: add the SQL guard to module/auth/storage/store.go TouchLastActive: UPDATE … WHERE last_active_at < now() - interval (the throttle window), so replicas without a shared cache still write at most once per window (ENG-575). (from HF-5.3)
- From HF-5.6: auth store has no InTx, so auth.signedOut / signedOutEverywhere / signedUp publish right after the change. Add InTx (dbtx.Run) and publish them inside the transaction (ENG-489, D5); signedUp may stay logged-not-returned so sign-in never fails on it. (from HF-5.6)

## Log

- 2026-10-31 todo → in-progress (task/hf-5-12)
- 2026-10-31 in-progress → done (task/hf-5-12) in 11m: auth to the convention: use-case structs (27) with Providers{Members,BanList,Appeals,Legal}, one file per operation + routes.go/schemas.go, model per entity, storage per table with InTx; users row via users AuthReads (new users/*/auth_reads.go) late-bound in adapters_auth.go; signedOut/signedOutEverywhere/signedUp published inside the transaction (signedUp in a savepoint, never fails sign-in); last_active_at SQL guard; tabledebt/auth.txt deleted; OpenAPI diff empty. Port.Accounts adapter lives in module/auth/accounts.go (biz imports port DTOs), recorded with task decide.
