---
title: "BP-1.5 API: chats on a conversation gate, calls out"
id: BP-1.5
kind: phase
plan: BP-1
status: todo
area: api
model: opus
brainstorm: no
priority: P0
owner:
branch:
blocked_by: [BP-1.4]
specs: []
created: 2026-11-01
updated: 2026-11-01
order: 5
---

# BP-1.5 API: chats on a conversation gate, calls out

Plan: [BP-1](./plan)

## Goal

`chats` is a messages-only module opened through a consumer-declared `ConversationGate` port, independent of matches.

## Spec

Rules from BP-1.3 Notes (merge `plan/bp-1` first if BP-1.3 is merged); `docs/new-project.md` §2 row for `chats`.

## Files owned

- Modify/delete: `apps/api/module/chats/**`, its `internal/app/adapters_chats.go` and its own adapter entries, its `internal/enum/<chats>.go` and matching `packages/core/src/enums|constants/<chats>.ts` (ENG-574), plus new `internal/app/adapters_chats.go` and chats' line in `modules.go`.
- Not owned: other modules, `migrations/`, `common/apperror/codes.go`, `module/users/registry.go`, `modules.go` beyond this module's `New(...)` call (BP-1.13 owns shared files; list needed changes in Notes).

## Steps

1. Merge `origin/plan/bp-1`. Read the module and §2.
2. Cut: calls (start/answer/join/decline/end/keep-alive/ringing/timeout, LiveKit config), voice uploads, GIFs (`gifs/` vendor + `component` if only used here), icebreakers, `on_match_created` / `on_match_unmatched` / `match_conversation`, spam classifier, `set_video_calls`. Add `port.ConversationGate{ CanMessage(ctx, from, to uuid) (bool, error) }` in chats' Providers, `POST /v1/conversations` (open or return the 1-1 conversation, refuse with `CHAT_NOT_ALLOWED`) via `pnpm gen api:operation`, and the default binding in `internal/app/adapters_chats.go` (allowed unless safety reports a block either way). Realtime events: drop call events.
3. Remove the cut operations from `transport/http`, biz files, storage files, jobs/listeners (`model/jobs.go`), and their `port` methods if no kept consumer uses them.
4. Tables you no longer use, error code groups to drop, registry rows: list in Notes for BP-1.13 (do not edit the baseline).
5. Resolve every `TODO(BP-1.5)` left by BP-1.4.

Always: commit on `task/bp-1-5` as you go (`<area>: <what>`, last line `BP-1.5`), merge `origin/plan/bp-1` (never rebase) before the final gate, push the branch `task/bp-1-5` to origin (never `plan/bp-1` / `master`). Placeholders only, no real tests (owner rule): a test you would write becomes a named skipped stub next to the code (Go `t.Skip("test ticket: <scenario>")`, TS `it.todo("<scenario>")`) and a line under *Tests needed* in Notes.

## Acceptance

- [ ] `module/chats` holds only the kept behaviour; `go build ./... && go vet ./...` pass.

## Gates

- [ ] `pnpm --filter api lint`, `pnpm --filter api typecheck`, `pnpm format:check`. Shared checks (`check:enums`, `check:user-data`, `check:migrations`, `check:openapi`) may stay red until BP-1.13: list them.

## Notes

## Log
