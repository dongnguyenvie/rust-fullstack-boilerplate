---
title: "BP-1.10 API: safety trimmed to block and report"
id: BP-1.10
kind: phase
plan: BP-1
status: done
area: api
model: sonnet
brainstorm: no
priority: P0
owner: Nolan
branch: task/bp-1-10
blocked_by: [BP-1.4]
specs: []
created: 2026-11-01
updated: "2026-11-01"
order: 10
started: "2026-11-01"
finished: "2026-11-01"
minutes: 4
---

# BP-1.10 API: safety trimmed to block and report

Plan: [BP-1](./plan)

## Goal

`safety` keeps block, unblock, report with snapshots and user flags.

## Spec

Rules from BP-1.3 Notes (merge `plan/bp-1` first if BP-1.3 is merged); `docs/new-project.md` §2 row for `safety`.

## Files owned

- Modify/delete: `apps/api/module/safety/**`, its `internal/app/adapters_safety.go` and its own adapter entries, its `internal/enum/<safety>.go` and matching `packages/core/src/enums|constants/<safety>.ts` (ENG-574), `internal/app/adapters_safety.go`.
- Not owned: other modules, `migrations/`, `common/apperror/codes.go`, `module/users/registry.go`, `modules.go` beyond this module's `New(...)` call (BP-1.13 owns shared files; list needed changes in Notes).

## Steps

1. Merge `origin/plan/bp-1`. Read the module and §2.
2. Cut: contact blocking (`contact_*`), offensive-send confirmations, snapshots of removed modules (profile/match parts). Provide the read port `IsBlocked(a, b)` used by chats/users/photos adapters.
3. Remove the cut operations from `transport/http`, biz files, storage files, jobs/listeners (`model/jobs.go`), and their `port` methods if no kept consumer uses them.
4. Tables you no longer use, error code groups to drop, registry rows: list in Notes for BP-1.13 (do not edit the baseline).
5. Resolve every `TODO(BP-1.10)` left by BP-1.4.

Always: commit on `task/bp-1-10` as you go (`<area>: <what>`, last line `BP-1.10`), merge `origin/plan/bp-1` (never rebase) before the final gate, push the branch `task/bp-1-10` to origin (never `plan/bp-1` / `master`). Placeholders only, no real tests (owner rule): a test you would write becomes a named skipped stub next to the code (Go `t.Skip("test ticket: <scenario>")`, TS `it.todo("<scenario>")`) and a line under *Tests needed* in Notes.

## Acceptance

- [ ] `module/safety` holds only the kept behaviour; `go build ./... && go vet ./...` pass.

## Gates

- [ ] `pnpm --filter api lint`, `pnpm --filter api typecheck`, `pnpm format:check`. Shared checks (`check:enums`, `check:user-data`, `check:migrations`, `check:openapi`) may stay red until BP-1.13: list them.

## Notes

Shipped: `module/safety` is block, report (snapshots, auto-hide) and user flags. Cut: contact blocking (SAF-47..57: `contact_*` biz, storage, model, routes `reportableContacts`, `contactBlockConfig`, `contactBlocks`, `syncContactBlocks`, `removeAllContactBlocks`), offensive-send confirmations, swipe guard and like-ratio check, match ending, past contacts, both jobs (nightly like-ratio, send-anyway purge; only the `users.purged` listener is left). Providers now `Members`, `Snapshots`, `Conversations`, `Objects`. Port keeps `BlockedAmong`, `IsBlocked(a, b)` (renamed from `IsBlockedEitherWay`, no outside caller), `BlockedIDs`, `RaiseFlag`, `ResolveFlag`, `AutoHiddenIDs` and `ModerationReads`. Snapshot keeps the name and the gallery; chat evidence drops GIF / voice. Enums trimmed in Go and `@repo/core`: `ReportContext` MATCH / PAST_CONTACT, `UserFlagType` LIKE_EVERYONE / OFFENSIVE_MESSAGES, `ContactKind`. The BP-1.4 `TODO(BP-1.10)` markers are resolved. There is no unblock operation in the module (the ticket Goal says "unblock"; SAF-1 is "no unblock"), left as is.

For BP-1.13 (shared files):

- Tables no longer used: `contact_blocks`, `contact_identity_hashes`, `contact_index_state`, `offensive_send_confirmations`; drop them from the baseline and from `module/users/registry.go` (rows for them, `check:user-data` is green now only because the baseline is unchanged).
- Error codes to drop in `common/apperror/codes.go` and `@repo/core` SafetyErrorCode: `PEPPER_OUTDATED`, `INVALID_HASHES`.
- Config: `Moderation.ContactBlockPepper` / `CONTACT_BLOCK_PEPPER` in `internal/config/config.go` (and its test, `.env` examples); `CONTACT_BLOCK_RULES` if present.
- `UserFlagType.PHOTO_REJECTIONS` stays until BP-1.6 removes screening; then drop it from the enum (Go + core). Moderation's huma `enum:"..."` tags (`admin_flag_queue.go`, `schemas.go`) still list `LIKE_EVERYONE`, `OFFENSIVE_MESSAGES`, `MATCH`, `PAST_CONTACT`: BP-1.6 owns them.
- `modules.go` `safety.New(...)` call updated (providers above); `internal/app/adapters_safety.go` is trimmed (`safetyNoMatches`, `safetyNoSwipes`, cards, identities removed).
- Consumers: chats (BP-1.5) and the BP-1.4 chats stub bind `Blocks` to `sf.Port()` (`BlockedAmong`, `IsBlocked`); users directory (BP-1.8), photos (BP-1.9) can bind `IsBlocked` / `BlockedIDs` / `AutoHiddenIDs`.
- Gates: `pnpm gates:api` passes entirely (check:go incl. openapi, enums, user-data, migrations; lint:names) plus `format:check`. `pnpm check:openapi` regenerates nothing; the contract lost 5 operations, the web / mobile Orval outputs follow in BP-1.14 / 1.18.

Tests needed (BP-1.23):

- http, `module/safety`: blockUser idempotent; self `INVALID_TARGET`; unknown `NOT_FOUND`; reportUser blocks too, merges a repeat report inside 30 days, `OTHER` needs details, 11th report of the day `RATE_LIMITED`.
- unit, `biz/auto_hide`: UNDERAGE hides at once; 3 distinct trusted reporters in 30 days hide; low-trust reports trigger neither.
- unit, `biz/block_reads`: `BlockedAmong` and `IsBlocked` count a block either way.
- integration, `users.purged` listener deletes the member's blocks, keeps reports.

## Log

- 2026-11-01 todo → in-progress (Nolan)
- 2026-11-01 in-progress → done (Nolan) in 4m: safety trimmed to block, report, flags; contact blocking, offensive-send, swipe checks, match ports out
