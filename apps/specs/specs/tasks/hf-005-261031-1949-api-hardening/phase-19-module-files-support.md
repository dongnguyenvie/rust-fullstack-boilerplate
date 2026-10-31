---
title: HF-5.19 API modules files and support to the convention
id: HF-5.19
kind: phase
plan: HF-5
status: done
area: api
model: sonnet
brainstorm: no
priority: P0
owner: task/hf-5-19
branch: plan/hf-5
blocked_by: [HF-5.9]
specs: [ENG-36, ENG-37, ENG-81, ENG-91, ENG-102, ENG-103, ENG-350, ENG-352, ENG-355, ENG-471, ENG-474, ENG-480, ENG-484, ENG-486, ENG-488, ENG-510, ENG-517, ENG-567, ENG-569, ENG-571]
created: 2026-10-31
updated: "2026-10-31"
order: 19
started: "2026-10-31"
finished: "2026-10-31"
minutes: 7
---

# HF-5.19 API modules files and support to the convention

Plan: [HF-5](./plan)

## Goal

The files and support module follows the one module convention (plan D7, D8) and its review findings are
fixed, with the OpenAPI contract unchanged.

## Spec

D7..D9 of the plan; ENG-350, ENG-352, ENG-355, ENG-471, ENG-473, ENG-481, ENG-567, ENG-571 as
HF-5.1 wrote them; the module's product rules stay as they are.

## Files owned

- Modify: `module/files/**`, `module/support/**`; its own line(s) in `internal/app/modules.go` (shared list, minimal edit, D10); its adapter file
  `internal/app/adapters_<this module>.go`; its debt file `apps/api/tools/checkstructure/tabledebt/<module>.txt` (delete it).
- Create: new `*_reads.go` / `*_writes.go` files in provider modules for the reads this module stops
  doing on their tables (D9.4); existing files of other modules are not edited.

## Steps

1. Read `module/matches` (the reference after HF-5.9) and `pnpm gen api:module --help`; follow D9
   steps 1..6 in order.
2. Findings of this module (review 2026-10-31):
   - support constructor positional (`module.go:23`): Providers (D7).
   - Keep HF-5.8's public-upload restriction.

## Acceptance

- [ ] Constructor `New(d, Providers{…})` (or `New(d)`), D8 shape, one operation per file,
      `routes.go`, wire structs only in `transport/http`.
- [ ] No local copy of `output` / `wrap` / `member` / `first` / `publish`.
- [ ] `tools/checkstructure/tabledebt/<module>.txt` of this module is deleted.
- [ ] `diff` of the contract before / after is empty (D9.1).

## Gates

- [ ] `pnpm gates:api`; no tests. Before done: `git merge plan/hf-5`, run it again.

## Notes

- After `git merge plan/hf-5` (head 3ee3fa63) `pnpm gates:api` fails only in `module/photos/biz/swipes_reads.go:7` (`undefined: Service`, HF-5.18 vs HF-5.34), not in files / support; all gates passed on this branch before the merge and the OpenAPI diff is empty.
- support reads the requester's account through new `users/{port,biz}/support_reads.go` + `users/support_reads.go` (reuses the existing `FindUsers`); `internal/app/modules.go` builds `sp` after `us`. `files` needed no Providers (`New(d)`), no debt file of its own. The nested upload struct is named `UploadStruct` to keep the published schema name.

## Log

- 2026-10-31 todo → in-progress (task/hf-5-19)
- 2026-10-31 in-progress → done (task/hf-5-19) in 7m: files and support to the convention (use-case structs, routes/schemas/one file per operation, httpx helpers, support Providers{Files, Members}, users support_reads, support tabledebt deleted, OpenAPI unchanged)
