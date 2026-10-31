---
title: "BP-1.11 API: notifications adapted"
id: BP-1.11
kind: phase
plan: BP-1
status: done
area: api
model: sonnet
brainstorm: no
priority: P0
owner: Nolan
branch: task/bp-1-11
blocked_by: [BP-1.4]
specs: []
created: 2026-11-01
updated: "2026-11-01"
order: 11
started: "2026-11-01"
finished: "2026-11-01"
minutes: 10
---

# BP-1.11 API: notifications adapted

Plan: [BP-1](./plan)

## Goal

`notifications` keeps push tokens, push delivery, marketing; dating notification types are gone.

## Spec

Rules from BP-1.3 Notes (merge `plan/bp-1` first if BP-1.3 is merged); `docs/new-project.md` §2 row for `notifications`.

## Files owned

- Modify/delete: `apps/api/module/notifications/**`, its `internal/app/adapters_notifications.go` and its own adapter entries, its `internal/enum/<notifications>.go` and matching `packages/core/src/enums|constants/<notifications>.ts` (ENG-574).
- Not owned: other modules, `migrations/`, `common/apperror/codes.go`, `module/users/registry.go`, `modules.go` beyond this module's `New(...)` call (BP-1.13 owns shared files; list needed changes in Notes).

## Steps

1. Merge `origin/plan/bp-1`. Read the module and §2.
2. Cut: dating notification types (match, like, super like, message-from-match wording, verification), push gate `Providers` fields `Blocks`, `Matches`, `Chats`, `Swipes`, `Verifications` except what kept modules need (chats message push stays, gated by safety block). Re-type `notification_preferences` to kept types (list the column change in Notes).
3. Remove the cut operations from `transport/http`, biz files, storage files, jobs/listeners (`model/jobs.go`), and their `port` methods if no kept consumer uses them.
4. Tables you no longer use, error code groups to drop, registry rows: list in Notes for BP-1.13 (do not edit the baseline).
5. Resolve every `TODO(BP-1.11)` left by BP-1.4.

Always: commit on `task/bp-1-11` as you go (`<area>: <what>`, last line `BP-1.11`), merge `origin/plan/bp-1` (never rebase) before the final gate, push the branch `task/bp-1-11` to origin (never `plan/bp-1` / `master`). Placeholders only, no real tests (owner rule): a test you would write becomes a named skipped stub next to the code (Go `t.Skip("test ticket: <scenario>")`, TS `it.todo("<scenario>")`) and a line under *Tests needed* in Notes.

## Acceptance

- [ ] `module/notifications` holds only the kept behaviour; `go build ./... && go vet ./...` pass.

## Gates

- [ ] `pnpm --filter api lint`, `pnpm --filter api typecheck`, `pnpm format:check`. Shared checks (`check:enums`, `check:user-data`, `check:migrations`, `check:openapi`) may stay red until BP-1.13: list them.

## Notes

Shipped: `NotificationType` is `new_message` only (Go enum and `packages/core` enum); push gate keeps Accounts, Blocks, Chats (`Conversation`, `IsViewing`, `UnreadMessages`); Matches, Swipes, Verifications, Photos providers, call/match/super-like/verification listeners, `internal/app/adapters_notifications.go` removed; `modules.go` New(...) call trimmed. Preferences are `newMessage` only (NTF-13). Campaign segment `NO_PHOTOS` renamed `ONBOARDING_UNFINISHED` (MKT-8; Go + core marketing enum, http enum tags). No TODO(BP-1.11) left.

For BP-1.13:
- `notification_preferences`: drop columns `new_match`, `super_like`, `account_updates` (keep `new_message`) in the new baseline.
- Regenerate openapi (preferences schema, segment enum); web/mobile clients follow.
- Not touched, other owners: `module/photos/notifications_reads.go` + `LivePhotoCounts` (BP-1.9, now unused by notifications); chats `TopicCallRinging/TopicCallMissed` and port `CallRinging` (BP-1.5); moderation `TopicVerificationDecided` / `VerificationOutcome` (BP-1.6); `module/chats/port` `Conversation.MatchID` unused here.
- Error codes / registry: no notifications-specific rows to drop.
- Types "moderation notices" and "account" named in the spec have no trigger yet; add with a toggle when a module needs them.
- Local note: on Windows run pnpm with `npm_config_script_shell` set to Git bash, else `format:check` (`test -z`) fails.

Tests needed: unit PushGate.Allow (blocked, conversation closed, viewing, hidden/banned); unit PushTextFor collapse; unit Preferences.Enabled; http PATCH /v1/notification-preferences with `newMessage`; integration audience `ONBOARDING_UNFINISHED` segment.

## Log

- 2026-11-01 todo → in-progress (Nolan)
- 2026-11-01 in-progress → done (Nolan) in 10m: notifications trimmed to new_message push, tokens, marketing; dating types/providers/listeners out
