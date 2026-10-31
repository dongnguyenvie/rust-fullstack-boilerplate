---
title: "HF-5.22 API module moderation part 1: screening and verification sub-folders"
id: HF-5.22
kind: phase
plan: HF-5
status: done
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
finished: "2026-10-31"
minutes: 24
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

- Shape: `moderation/screening/` and `moderation/verification/` each have `biz/` (`deps.go` with
  `Store` / `Deps` / `// gen:store`, one struct per use case, shared steps as unexported helpers:
  `screenings`, `decider`, `owned`, `badgeOf`, `stateOf`, `viewsOf`, `deleteSelfie`) and `storage/`
  (`store.go` + `photo_reviews.go` / `verification_requests.go`). The entities stay in the module's
  one `model/`, now one file per table plus `errors.go`, `events.go`, `jobs.go` (schedule ids and
  crons too), `constants.go` (with the audit vocabulary and `AuditEntry`). Job, schedule, lane and
  topic names are unchanged.
- Import direction: the sub-folders import the parent `moderation/biz` (its `Claim`, `AccountState`,
  `UploadSlot` / `UploadedFile`, `OffsetOf` / `OffsetPage`) and declare `Claims` / `Auditor`
  interfaces that the parent `*biz.Service` fills (`AssertFree`, `ClaimsFor`, `DropClaims`,
  `Record`); the parent never imports a sub-folder. HF-5.23 may move that shared kernel (claims,
  audit, offset pages) into its own sub-folder.
- Table debt: photos, profile_videos, profiles and profile_prompts are gone from
  `tabledebt/moderation.txt` through new `photos/{port,biz,storage}/moderation_reads.go` +
  `photos/moderation_reads.go` (pending / approved media, main photo, status, rewritten original)
  and `profiles/.../moderation_reads.go` (verified badge, `ClearField` for CLEAR_CONTENT, which
  `biz/actions.go` now calls through `Providers.ProfileFields`). The file is not deleted: admin_accounts,
  report_snapshots, reports, user_flags and users are the queues' and sanctions' (HF-5.23). The
  sweep's `NOT EXISTS` join of photos with photo_reviews became pages of the photos port's pending
  media filtered by `ScreenedAmong`.
- `UpdateReview` / `UpdateVerification` write column maps instead of `Save` (the HF-5.23 finding
  `storage/gorm.go:573,728` was these two); the purge and the selfie deletion are their own
  column updates (`MarkPurged`, `MarkSelfieDeleted`).
- Transport: `http.go` is `routes.go`; every file uses `common/httpx` (no local `output` / `wrap` /
  `member`); the 8 screening and verification operations are one file each with their wire structs
  and mappers (`schemas.go`: `PhotoItem`, `VerificationItem`, `VerificationPhoto`, `MyVerification`,
  `VerificationOutput`). `Claim` stays `biz.Claim` (the report queue shares the schema) until
  HF-5.23; the admin section shape `PhotoScreening` is in `port`. `diff` of the contract is empty.
- `internal/app`: the moderation line is `moderation.New(d, provide("moderation", Providers{…}))`;
  profiles is built after moderation, so `adapters_moderation.go` holds `moderationProfiles`, filled
  by one line after `profiles.New`. `wiring.go`'s `moderationAccounts`, `moderationChats` and
  `verificationFiles` are reused unchanged (HF-5.27).
- For HF-5.14 / HF-5.18: the new `photos/moderation_reads.go` reaches the store as
  `m.handler.Svc.Store.(biz.ModerationReadsStore)` and `profiles/moderation_reads.go` as
  `m.svc.Store.(…)` (the HF-5.12 pattern); converting those `module.go` files must keep them.
- For HF-5.23: `pnpm gen api:operation moderation …` now finds `routes.go`, but `Handler` has no
  `Store` / `Deps` and the parent `biz` has no `// gen:store` yet: do not run it before the parent
  is converted.
- For HF-5.27: `checkstructure` takes `parts[2]` of `module/<m>/…` as the layer, so in a sub-folder
  (`module/moderation/screening/biz`) the biz-imports and storage ↔ transport rules and the
  `txCarrier` check do not run (`tables` does). The sub-folders follow them by hand.

## Log

- 2026-10-31 todo → in-progress (task/hf-5-22)
- 2026-10-31 in-progress → done (task/hf-5-22) in 24m: screening/ and verification/ sub-folders (biz use-case structs, storage), model split per table, New(d, Providers), routes.go + httpx + one file per screening/verification operation, photos/profiles moderation_reads ports (photos, profile_videos, profiles, profile_prompts off the debt; the rest is HF-5.23's), Save -> column maps; contract identical
