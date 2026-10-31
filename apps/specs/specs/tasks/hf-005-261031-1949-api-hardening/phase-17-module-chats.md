---
title: HF-5.17 API module chats to the convention
id: HF-5.17
kind: phase
plan: HF-5
status: in-progress
area: api
model: opus
brainstorm: no
priority: P0
owner: task/hf-5-17
branch: plan/hf-5
blocked_by: [HF-5.9]
specs: [ENG-36, ENG-37, ENG-81, ENG-91, ENG-102, ENG-103, ENG-350, ENG-352, ENG-355, ENG-471, ENG-474, ENG-480, ENG-484, ENG-486, ENG-488, ENG-510, ENG-517, ENG-567, ENG-569, ENG-571]
created: 2026-10-31
updated: "2026-10-31"
order: 17
started: "2026-10-31"
started_at: "2026-10-31T14:15:18.616Z"
---

# HF-5.17 API module chats to the convention

Plan: [HF-5](./plan)

## Goal

The chats module follows the one module convention (plan D7, D8) and its review findings are
fixed, with the OpenAPI contract unchanged.

## Spec

D7..D9 of the plan; ENG-350, ENG-352, ENG-355, ENG-471, ENG-473, ENG-481, ENG-567, ENG-571 as
HF-5.1 wrote them; the module's product rules stay as they are.

## Files owned

- Modify: `module/chats/**`; its own line(s) in `internal/app/modules.go` (shared list, minimal edit, D10); its adapter file
  `internal/app/adapters_<this module>.go`; its debt file `apps/api/tools/checkstructure/tabledebt/<module>.txt` (delete it).
- Create: new `*_reads.go` / `*_writes.go` files in provider modules for the reads this module stops
  doing on their tables (D9.4); existing files of other modules are not edited.

## Steps

1. Read `module/matches` (the reference after HF-5.9) and `pnpm gen api:module --help`; follow D9
   steps 1..6 in order.
2. Findings of this module (review 2026-10-31):
   - Constructor today positional (`module.go:34`): Providers (D7).
   - `chats/provider/` (video calls, GIFs): vendor drivers per ENG-350, one folder name used repo-wide
     for module vendor drivers; pick the name in HF-5.9's template (`<module>/<vendor>/` or
     `<module>/provider/<vendor>/`) — follow what HF-5.9 recorded.
   - `transport/http/http.go` 439 lines and `storage/gorm.go` 421 lines: split per D8.
   - `biz/calls.go` (433 lines, `:430` call timeouts): split; check there is a sweep for stuck calls.
   - Keep HF-5.8's typing throttle.

## Acceptance

- [ ] Constructor `New(d, Providers{…})` (or `New(d)`), D8 shape, one operation per file,
      `routes.go`, wire structs only in `transport/http`.
- [ ] No local copy of `output` / `wrap` / `member` / `first` / `publish`.
- [ ] `tools/checkstructure/tabledebt/<module>.txt` of this module is deleted.
- [ ] `diff` of the contract before / after is empty (D9.1).

## Gates

- [ ] `pnpm gates:api`; no tests. Before done: `git merge plan/hf-5`, run it again.

## Notes

- From HF-5.6: listeners have no order: chats OnMatchCreated may run after the match's unmatched job; check the match is still active before opening the conversation. (from HF-5.6)

## Log

- 2026-10-31 todo → in-progress (task/hf-5-17)
