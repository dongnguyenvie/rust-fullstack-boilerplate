---
title: "HF-5.23 API module moderation part 2: actions, queues, appeals, reports"
id: HF-5.23
kind: phase
plan: HF-5
status: done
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
finished: "2026-10-31"
minutes: 22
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
- Shape: the parent `biz/` is one use case per file (`Act`, `ClaimItem`, `ReleaseItem`, `SweepClaims`,
  `ModerationActions`, `Notices`, `AcknowledgeNotice`, `EndSuspension` (Run + Sweep), `FindBan`, `OnBanList`,
  `BanEntries`, `AddBanEntry`, `RemoveBanEntry`, `AppealOffers` (ForUser / ForBan), `SubmitAppeal`, `AppealQueue`,
  `DecideAppeal`, `ReportQueue`, `ReportCase`, `ResolveReport`, `QueueCounts`, `FlagQueue`, `DismissFlag`,
  `DayCounts`, `ReportsSection`), `deps.go` with `Store` (`// gen:store`) / `Deps`, shared steps as helpers
  (`reportItems`, `appealItems`, `flagItems`, `liftAutoHide`, `banHash`, `stillApplies`, tokens) and the shared
  kernel `Claims` and `Recorder` (the sub-folders' `Claims` / `Auditor`). `Service` and the 85-method `Store` are
  gone; `storage/` is `store.go` + one file per table (`moderation_claims`, `moderation_actions`, `ban_entries`,
  `ban_appeals`) + `queue_totals.go`. biz has no json tags (cursors and the appeal-token payload are untagged;
  JSON decoding is case-insensitive, so cursors issued before still decode).
- Transport: one file per operation (18 new) + `routes.go`, every wire struct in `transport/http` with its mapper
  (`schemas.go`: `Claim`, `Action`, `ReportItem`, `FlagItem`, `AppealReport`, `AppealItem`, `BanEntry`). The admin
  member-page sections (`sanctions`, `reports`, `banList`, `photoScreenings`) are built in
  `transport/http/sections.go` and handed to `port.New(port.Cases{…, Sections})`, so `PhotoScreening` left `port`.
  `diff` of the contract is empty (before and after `git merge plan/hf-5`).
- Table debt: `tabledebt/moderation.txt` is deleted. reports, report_snapshots, user_flags go through new
  `safety/{biz,port,storage}/moderation_reads.go` + `safety/moderation_reads.go` (one adapter fills
  `Providers.Reports` and `Providers.UserFlags`; writes join the sanction's transaction); admin_accounts through
  new `admin/{biz,port,storage}/moderation_reads.go` + `admin/moderation_reads.go` (`StaffEmails`); users through
  the existing `us.MatchesReads()` `DemoAmong` (the REPORTS / BANS metric now filters the day's reporter and banned
  ids instead of a `users` subquery). admin and users are built after moderation: `moderationLate` in
  `adapters_moderation.go`, filled by `mdLate.demo = …` after users and `mdLate.staff = ad.ModerationReads()`; for
  that the admin module in `modules.go` is built into `ad :=` before the module list (its Providers unchanged).
  moderation's `port.UsersReads` (users' admin search) now reads safety's `FlaggedAmong` / `OpenReportedAmong`.
- Findings: `Act` is validate (`newAction`, `target`) / `apply` + `transition` in the transaction / `entry` +
  `afterCommit`, the audit and the follow-ups registered with `dbtx.AfterCommit` (HF-5.2 note); the appeal queue
  reads a page in 6 batched queries instead of 4 per row (an appeal whose action row is missing is skipped instead
  of emptying the page); `queues.go` split into the queue use cases; `CLEAR_CONTENT` is gated by `content:clear`;
  no `Save` left in moderation storage; `FlaggedUserIDs` / `OpenReportedUserIDs` deleted (HF-5.13 note).
- Spec: MOD-34 in `moderation.md` (not owned) lists only `user:*` for sanctions; admin.md already has
  `content:clear`. HF-5.28 or the spec owner may add "`content:clear` for CLEAR_CONTENT" to MOD-34.

## Log

- 2026-10-31 todo → in-progress (task/hf-5-23)
- 2026-10-31 in-progress → done (task/hf-5-23) in 22m: moderation queues, sanctions, ban list and appeals to the convention: use-case structs, one op per file, wire structs in transport/http; reports/flags/snapshots via safety moderation_reads, staff emails via admin moderation_reads, demo via users DemoAmong; debt file deleted; Act audit/after on AfterCommit, appeals batched, CLEAR_CONTENT uses content:clear; contract identical, gates:api green
