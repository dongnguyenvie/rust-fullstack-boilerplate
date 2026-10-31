---
title: "HF-5.23 API module moderation part 2: actions, queues, appeals, reports"
id: HF-5.23
kind: phase
plan: HF-5
status: in-progress
area: api
model: opus
brainstorm: no
priority: P0
owner: task/hf-5-23
branch: plan/hf-5
blocked_by: [HF-5.22]
specs: [ENG-36, ENG-37, ENG-81, ENG-91, ENG-102, ENG-103, ENG-350, ENG-352, ENG-355, ENG-471, ENG-474, ENG-480, ENG-484, ENG-486, ENG-488, ENG-510, ENG-517, ENG-567, ENG-569, ENG-571]
created: 2026-10-31
updated: "2026-10-31"
order: 23
started: "2026-10-31"
started_at: "2026-10-31T14:50:43.958Z"
---

# HF-5.23 API module moderation part 2: actions, queues, appeals, reports

Plan: [HF-5](./plan)

## Goal

The moderation (part 2) module follows the one module convention (plan D7, D8) and its review findings are
fixed, with the OpenAPI contract unchanged.

## Spec

D7..D9 of the plan; ENG-350, ENG-352, ENG-355, ENG-471, ENG-473, ENG-481, ENG-567, ENG-571 as
HF-5.1 wrote them; the module's product rules stay as they are.

## Files owned

- Modify: `module/moderation/**` for actions, queues, appeals, reports; its own line(s) in `internal/app/modules.go` (shared list, minimal edit, D10); its adapter file
  `internal/app/adapters_<this module>.go`; its debt file `apps/api/tools/checkstructure/tabledebt/<module>.txt` (delete it).
- Create: new `*_reads.go` / `*_writes.go` files in provider modules for the reads this module stops
  doing on their tables (D9.4); existing files of other modules are not edited.

## Steps

1. Read `module/matches` (the reference after HF-5.9) and `pnpm gen api:module --help`; follow D9
   steps 1..6 in order.
2. Findings of this module (review 2026-10-31):
   - Read HF-5.21's owner decision for `reports` / `user_flags` first.
   - `biz/actions.go:52` `Act` 120 lines: split; HF-5.2 made the sanction one transaction, keep it.
   - `biz/appeals.go:315-337` four queries per appeal row: batch.
   - `biz/queues.go` (524 lines) per D8.
   - `moderation/transport/http/queues.go:24` `CLEAR_CONTENT` gated by `user:warn`: use `content:clear`
     (admin permission keys in `packages/core`).
   - `storage/gorm.go:573,728` `Save` on full rows: column maps.
   - After this phase the moderation `Store` interface is gone; each use case declares its own.

## Acceptance

- [ ] Constructor `New(d, Providers{…})` (or `New(d)`), D8 shape, one operation per file,
      `routes.go`, wire structs only in `transport/http`.
- [ ] No local copy of `output` / `wrap` / `member` / `first` / `publish`.
- [ ] `tools/checkstructure/tabledebt/<module>.txt` of this module is deleted.
- [ ] `diff` of the contract before / after is empty (D9.1).

## Gates

- [ ] `pnpm gates:api`; no tests. Before done: `git merge plan/hf-5`, run it again.

## Notes

- From HF-5.2: moderation Act still runs its audit and afterAction (session revocation, ended matches, event) on the request ctx after commit; register them with dbtx.AfterCommit (runs on WithoutCancel). (from HF-5.2)
- From HF-5.13: nothing calls moderation FlaggedUserIDs / OpenReportedUserIDs any more (users uses the new users_reads FlaggedAmong / OpenReportedAmong); delete them. (from HF-5.13)

## Log

- 2026-10-31 todo → in-progress (task/hf-5-23)
