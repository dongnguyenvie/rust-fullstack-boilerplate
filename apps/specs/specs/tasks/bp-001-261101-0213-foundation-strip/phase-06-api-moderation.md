---
title: "BP-1.6 API: moderation slim"
id: BP-1.6
kind: phase
plan: BP-1
status: done
area: api
model: sonnet
brainstorm: no
priority: P0
owner: Nolan
branch: task/bp-1-6
blocked_by: [BP-1.4]
specs: []
created: 2026-11-01
updated: "2026-11-01"
order: 6
started: "2026-11-01"
finished: "2026-11-01"
minutes: 6
---

# BP-1.6 API: moderation slim

Plan: [BP-1](./plan)

## Goal

`moderation` is slim: ban list, member actions (warn / suspend / ban / restore), appeals.

## Spec

Rules from BP-1.3 Notes (merge `plan/bp-1` first if BP-1.3 is merged); `docs/new-project.md` §2 row for `moderation`.

## Files owned

- Modify/delete: `apps/api/module/moderation/**`, its `internal/app/adapters_moderation.go` and its own adapter entries, its `internal/enum/<moderation>.go` and matching `packages/core/src/enums|constants/<moderation>.ts` (ENG-574), `component/{screening,faceverify}`, their lines in `internal/platform/deps.go`, `internal/app/deps.go`, `internal/config`, `.env.example`.
- Not owned: other modules, `migrations/`, `common/apperror/codes.go`, `module/users/registry.go`, `modules.go` beyond this module's `New(...)` call (BP-1.13 owns shared files; list needed changes in Notes).

## Steps

1. Merge `origin/plan/bp-1`. Read the module and §2.
2. Cut: photo and video screening, selfie/face verification (`verification_requests`), photo review queue; delete components `component/screening` and `component/faceverify` with their `platform.Deps` fields, `internal/app/deps.go` lines and env groups in `internal/config` + `apps/api/.env.example` (ENG-405). Keep `auth.Providers{BanList, Appeals}` answered by moderation.
3. Remove the cut operations from `transport/http`, biz files, storage files, jobs/listeners (`model/jobs.go`), and their `port` methods if no kept consumer uses them.
4. Tables you no longer use, error code groups to drop, registry rows: list in Notes for BP-1.13 (do not edit the baseline).
5. Resolve every `TODO(BP-1.6)` left by BP-1.4.

Always: commit on `task/bp-1-6` as you go (`<area>: <what>`, last line `BP-1.6`), merge `origin/plan/bp-1` (never rebase) before the final gate, push the branch `task/bp-1-6` to origin (never `plan/bp-1` / `master`). Placeholders only, no real tests (owner rule): a test you would write becomes a named skipped stub next to the code (Go `t.Skip("test ticket: <scenario>")`, TS `it.todo("<scenario>")`) and a line under *Tests needed* in Notes.

## Acceptance

- [ ] `module/moderation` holds only the kept behaviour; `go build ./... && go vet ./...` pass.

## Gates

- [ ] `pnpm --filter api lint`, `pnpm --filter api typecheck`, `pnpm format:check`. Shared checks (`check:enums`, `check:user-data`, `check:migrations`, `check:openapi`) may stay red until BP-1.13: list them.

## Notes

Shipped: moderation keeps ban list, member actions (warn / suspend / ban / restore), appeals, reports claim and queue counts (appeals only). Photo screening, selfie verification, `component/screening`, `component/faceverify`, the CLEAR_CONTENT action and the `Field` input are out. No `TODO(BP-1.6)` left. Gates: `pnpm gates:api`, `pnpm format:check` green after merging `origin/plan/bp-1`.

For BP-1.13 (shared files, not edited here):

- Tables unused: `photo_reviews`, `verification_requests`, column `moderation_actions.field`.
- Registry: drop the `verification_requests` row (`Purge: "moderation"`) in `module/users/registry.go`.
- Error codes to drop: FIELD_REQUIRED, ALREADY_VERIFIED, ALREADY_PENDING, NO_APPROVED_PHOTO, TOO_MANY_ATTEMPTS, UPLOAD_MISSING (and `ErrNotEligible` only if appeals stop using it; it is still used by `biz/submit_appeal.go`).
- Enums elsewhere: `FileFeatureTypeVerificationSelfie` (files), `ReportResolutionClearContent` (safety), `ModerationPriority`, `PermissionKeyContentClear`, `PermissionKeyPhotoReview` (admin permissions), `NotificationTypeVerificationDecided` (notifications); mirror in `packages/core`.
- `go.mod`: `aws-sdk-go-v2/service/rekognition` is probably unused, run `go mod tidy`.
- `internal/app/modules.go`: `notifications.Providers.Verifications: mod.Port()` goes with BP-1.11.

For BP-1.11 (notifications): `module/moderation/port` keeps a no-op compat shim (`VerificationOutcome`, `TopicVerificationDecided`, `Adapter.VerificationOutcome` returning `false`), marked `TODO(BP-1.11)`; notifications `push_gate.go` and `module.go` use it. Remove with the shim.

Dead code in other modules (BP-1.7 / BP-1.10): `ph.ModerationReads()`, `sf.Port()` / `ch.Port()` ChatPhotos methods, the `platform.Deps` image and upload use that moderation no longer needs. `ContactBlockPepper` config field stays for safety (BP-1.10).

Clients: web and mobile still use the removed core enums (admin photo and verification queues, verification flows); client gates stay red until those tickets merge (ENG-564). Specs: MOD rules on screening and verification are withdrawn by BP-1.3 / BP-1.13.

Tests needed:

- unit: act transitions (warn, suspend, ban, restore); suspension end and sweep jobs; claim item for a REPORT only; queue counts with appeals only.
- integration: appeals (submit, decide, uphold, overturn); ban-list hit on sign-in.
- http: `internal/app/moderation_http_test.go` still applies; admin queue counts, my notices.
- config: production refusals for the SMS provider.

## Log

- 2026-11-01 todo → in-progress (Nolan)
- 2026-11-01 in-progress → done (Nolan) in 6m: moderation slim: ban list, warn/suspend/ban/restore, appeals; screening and selfie verification out
