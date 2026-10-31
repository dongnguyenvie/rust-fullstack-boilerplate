---
title: "HF-5.22 API module moderation part 1: screening and verification sub-folders"
id: HF-5.22
kind: phase
plan: HF-5
status: in-progress
area: api
model: opus
brainstorm: no
priority: P0
owner: task/hf-5-22
branch: plan/hf-5
blocked_by: [HF-5.21]
specs: [ENG-36, ENG-37, ENG-81, ENG-91, ENG-102, ENG-103, ENG-350, ENG-352, ENG-355, ENG-471, ENG-474, ENG-480, ENG-484, ENG-486, ENG-488, ENG-510, ENG-517, ENG-567, ENG-569, ENG-571]
created: 2026-10-31
updated: "2026-10-31"
order: 22
started: "2026-10-31"
started_at: "2026-10-31T14:24:31.677Z"
---

# HF-5.22 API module moderation part 1: screening and verification sub-folders

Plan: [HF-5](./plan)

## Goal

The moderation (part 1) module follows the one module convention (plan D7, D8) and its review findings are
fixed, with the OpenAPI contract unchanged.

## Spec

D7..D9 of the plan; ENG-350, ENG-352, ENG-355, ENG-471, ENG-473, ENG-481, ENG-567, ENG-571 as
HF-5.1 wrote them; the module's product rules stay as they are.

## Files owned

- Modify: `module/moderation/**` for screening and verification only; its own line(s) in `internal/app/modules.go` (shared list, minimal edit, D10); its adapter file
  `internal/app/adapters_<this module>.go`; its debt file `apps/api/tools/checkstructure/tabledebt/<module>.txt` (delete it).
- Create: new `*_reads.go` / `*_writes.go` files in provider modules for the reads this module stops
  doing on their tables (D9.4); existing files of other modules are not edited.

## Steps

1. Read `module/matches` (the reference after HF-5.9) and `pnpm gen api:module --help`; follow D9
   steps 1..6 in order.
2. Findings of this module (review 2026-10-31):
   - moderation is a god object: `Service` with 21 dependencies, an 85-method `Store`, 5.5k lines,
     `storage/gorm.go` 870 lines, `biz/screening.go` 618, `biz/verification.go` 503.
   - This part moves photo / video / text screening and selfie verification into sub-folders with the
     module layers (ENG-350: `moderation/screening/`, `moderation/verification/`, each `biz`,
     `storage`, `model` as needed), each use case its own struct with only its deps, each store its
     own interface. Lane and job names stay (`moderation.*`, ENG-476, ENG-483: never renamed).
   - `storage/gorm.go:4` reads and writes `photos`, `profiles`, `profile_prompts` (`TODO(HF-3.x)`):
     through photos' and profiles' ports (new `*_reads.go` / `*_writes.go` files in those modules).
   - Leave actions, queues, appeals and reports for HF-5.23; keep the module compiling between parts.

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

- 2026-10-31 todo → in-progress (task/hf-5-22)
