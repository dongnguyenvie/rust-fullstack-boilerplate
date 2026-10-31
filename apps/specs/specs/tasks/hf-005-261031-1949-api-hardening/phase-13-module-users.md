---
title: HF-5.13 API module users to the convention
id: HF-5.13
kind: phase
plan: HF-5
status: in-progress
area: api
model: sonnet
brainstorm: no
priority: P0
owner: task/hf-5-13
branch: plan/hf-5
blocked_by: [HF-5.12]
specs: [ENG-36, ENG-37, ENG-81, ENG-91, ENG-102, ENG-103, ENG-350, ENG-352, ENG-355, ENG-471, ENG-474, ENG-480, ENG-484, ENG-486, ENG-488, ENG-510, ENG-517, ENG-567, ENG-569, ENG-571]
created: 2026-10-31
updated: "2026-10-31"
order: 13
started: "2026-10-31"
started_at: "2026-10-31T14:26:26.986Z"
---

# HF-5.13 API module users to the convention

Plan: [HF-5](./plan)

## Goal

The users module follows the one module convention (plan D7, D8) and its review findings are
fixed, with the OpenAPI contract unchanged.

## Spec

D7..D9 of the plan; ENG-350, ENG-352, ENG-355, ENG-471, ENG-473, ENG-481, ENG-567, ENG-571 as
HF-5.1 wrote them; the module's product rules stay as they are.

## Files owned

- Modify: `module/users/**`, `internal/app/export.go` (moves out); its own line(s) in `internal/app/modules.go` (shared list, minimal edit, D10); its adapter file
  `internal/app/adapters_<this module>.go`; its debt file `apps/api/tools/checkstructure/tabledebt/<module>.txt` (delete it).
- Create: new `*_reads.go` / `*_writes.go` files in provider modules for the reads this module stops
  doing on their tables (D9.4); existing files of other modules are not edited.

## Steps

1. Read `module/matches` (the reference after HF-5.9) and `pnpm gen api:module --help`; follow D9
   steps 1..6 in order.
2. Findings of this module (review 2026-10-31):
   - Read HF-5.12's table-owner decision first.
   - `users/storage/store.go` 657 lines: one file per table / interface.
   - `users/biz/admin_users.go:117-135` pulls `PaidUserIDs`, `FlaggedUserIDs`, `OpenReportedUserIDs`
     (`moderation/storage/admin_index.go:20,27`) as global lists into IN / NOT IN on every admin search:
     replace with a filter port the owners answer with an exists-subquery or a batch over the page's
     ids (new `*_reads.go` files in subscriptions and moderation, D9.4).
   - `internal/app/export.go:73` `ExportFiles` (118 lines, business rules in wiring): move into
     `users/biz` (data export, ACC rules), leaving an adapter in `internal/app/adapters_users.go`.
   - `internal/app/wiring.go:198` `States` calls `MemberByID` per id: a batch method in users' port.

## Acceptance

- [ ] Constructor `New(d, Providers{…})` (or `New(d)`), D8 shape, one operation per file,
      `routes.go`, wire structs only in `transport/http`.
- [ ] No local copy of `output` / `wrap` / `member` / `first` / `publish`.
- [ ] `tools/checkstructure/tabledebt/<module>.txt` of this module is deleted.
- [ ] `diff` of the contract before / after is empty (D9.1).

## Gates

- [ ] `pnpm gates:api`; no tests. Before done: `git merge plan/hf-5`, run it again.

## Notes

- users' email-change / phone-link verify calls auth port VerifyOtp, which accepts either challenge kind (the pending change binds the id); when users moves to the convention, ask auth for the kind-checked verify (biz verifyOtp, ACC-152). (from HF-5.7)

## Log

- 2026-10-31 todo → in-progress (task/hf-5-13)
