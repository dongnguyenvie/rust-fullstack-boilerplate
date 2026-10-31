---
title: HF-5.26 API module admin to the convention
id: HF-5.26
kind: phase
plan: HF-5
status: done
area: api
model: sonnet
brainstorm: no
priority: P0
owner: task/hf-5-26
branch: plan/hf-5
blocked_by: [HF-5.9, HF-5.7]
specs: [ENG-36, ENG-37, ENG-81, ENG-91, ENG-102, ENG-103, ENG-350, ENG-352, ENG-355, ENG-471, ENG-474, ENG-480, ENG-484, ENG-486, ENG-488, ENG-510, ENG-517, ENG-567, ENG-569, ENG-571]
created: 2026-10-31
updated: "2026-10-31"
order: 26
started: "2026-10-31"
finished: "2026-10-31"
minutes: 9
---

# HF-5.26 API module admin to the convention

Plan: [HF-5](./plan)

## Goal

The admin module follows the one module convention (plan D7, D8) and its review findings are
fixed, with the OpenAPI contract unchanged.

## Spec

D7..D9 of the plan; ENG-350, ENG-352, ENG-355, ENG-471, ENG-473, ENG-481, ENG-567, ENG-571 as
HF-5.1 wrote them; the module's product rules stay as they are.

## Files owned

- Modify: `module/admin/**`; its own line(s) in `internal/app/modules.go` (shared list, minimal edit, D10); its adapter file
  `internal/app/adapters_<this module>.go`; its debt file `apps/api/tools/checkstructure/tabledebt/<module>.txt` (delete it).
- Create: new `*_reads.go` / `*_writes.go` files in provider modules for the reads this module stops
  doing on their tables (D9.4); existing files of other modules are not edited.

## Steps

1. Read `module/matches` (the reference after HF-5.9) and `pnpm gen api:module --help`; follow D9
   steps 1..6 in order.
2. Findings of this module (review 2026-10-31):
   - `admin/biz/auth.go` 514 lines: split into use cases (sign-in, challenge, TOTP setup / confirm,
     refresh); keep HF-5.7's lockout and TOTP fixes.
   - The many `admin.With*` options in `internal/app/modules.go` become `Providers` fields (lists of
     metric sources and user detail sections).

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

- 2026-10-31 todo → in-progress (task/hf-5-26)
- 2026-10-31 in-progress → done (task/hf-5-26) in 9m: admin to the convention: Providers, use-case structs, one file per operation, wire types in transport/http, storage split; contract identical
