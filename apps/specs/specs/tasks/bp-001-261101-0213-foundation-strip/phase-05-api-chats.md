---
title: "BP-1.5 API: chats on a conversation gate, calls out"
id: BP-1.5
kind: phase
plan: BP-1
status: done
area: api
model: opus
brainstorm: no
priority: P0
owner: Nolan
branch: task/bp-1-5
blocked_by: [BP-1.4]
specs: []
created: 2026-11-01
updated: "2026-11-01"
order: 5
started: "2026-11-01"
finished: "2026-11-01"
minutes: 14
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

Done: chats is messages only (text, photo), opened through `createConversation`
(`POST /v1/conversations`, CHA-123..126). The gate `biz.ConversationGate` is in chats' Providers,
and its default binding `chatsGate` in `internal/app/adapters_chats.go` refuses a blocked pair.
The gate is asked on every create, and not on sends. The limit is 30 creates an hour. A new
conversation publishes `chats.conversationOpened`. Conversations are keyed by the ordered pair
`user_low_id` / `user_high_id`, which replaces `match_id`. Removed: calls (and LiveKit), voice
notes, GIFs (`gifs/`), icebreakers, the spam / "Are you sure?" classifier (`classifier/`), video
call switches, the match listeners and `matchConversation`. The core `CallStatus`,
`CallEndReason` and `CallEventType` enums, the `GIF` / `VOICE` / `CALL` message kinds, the voice
and GIF `MESSAGE_LIMITS` and `icebreaker.constant.ts` are gone too.

For BP-1.13 (shared files):

- Baseline, `conversations`: drop `match_id`, add `user_low_id`, `user_high_id` uuid NOT NULL
  and a unique index on (`user_low_id`, `user_high_id`). `OpenForPair` upserts on that pair, so
  it needs the index.
- Baseline: drop table `call_sessions` (and its registry row) and table
  `offensive_send_confirmations` if it is still there; in `messages`, drop the `gif_*`,
  `voice_*` and `call_*` columns and the `messages_call_id_key` index; drop
  `conversation_members.video_calls_enabled`.
- `common/apperror/codes.go` and core `ErrorCode`: add `CHAT_NOT_ALLOWED`
  (`model.ErrNotAllowed` defines it locally, TODO(BP-1.13)). Drop `CONFIRM_REQUIRED`,
  `GIF_UNAVAILABLE`, `VOICE_INVALID`, `CALLS_LOCKED` and `CALL_BUSY`.
- `internal/config` and `.env.example`: drop the `Chat` LiveKit, GIPHY and offensive-text
  settings; nothing reads them now.
- The conversation row `other` is `{ id, name }`; `photoUrl` (chat.md API) needs a photos
  provider for chats (TODO(BP-1.13) in `biz/conversation_view.go`).
- `apps/api/openapi.yaml` must be regenerated (`pnpm --filter api openapi`, `pnpm generate`): the
  call, GIF, voice upload, icebreaker, `setVideoCalls` and `matchConversation` operations are
  gone, and `createConversation` is new.

Other tickets:

- BP-1.11: the notifications call listeners still use `chatsport.TopicCallRinging` and
  `TopicCallMissed`, which nothing publishes now. They also still use `Chats.CallRinging`
  (always false) and `Conversation.MatchID` (always ""), all marked TODO(BP-1.11) in
  `port/`. Drop them with the call notifications.
- BP-1.10: `EvidenceMessage.GifURL` / `Voice*` are always nil, TODO(BP-1.10) for
  `internal/app/adapters_safety.go`. Safety's `SentAnyway` / `SpamSuspected` have no producer now.
- BP-1.8: `internal/app/adapters_users.go` maps the export `Ref` from `RecipientID`; that was
  `MatchID` and is a one-line change outside this ticket's files.
- Web and mobile (BP-1.15, BP-1.19): the trimmed core chat enums and constants break any client
  code that still uses calls, GIFs, voice or icebreakers (ENG-564).

Gates: `pnpm gates:api` passes (lint, typecheck, format, structure, openapi, enums, user-data,
migrations, names); `pnpm format:check` passes; `go build ./... && go vet ./...` pass.

Tests needed (stubs in `module/chats/biz/create_conversation_test.go`):

- createConversation opens a conversation for an allowed pair and publishes
  `chats.conversationOpened`. It returns an existing conversation without an event.
- Concurrent calls return one conversation.
- Refusals: oneself → `INVALID_TARGET`; an unknown or non-`ACTIVE` member → `NOT_FOUND`; a gate
  refusal → `CHAT_NOT_ALLOWED`, also for an existing pair (CHA-125); a blocked pair is refused by
  the default gate; the 31st call within an hour → `RATE_LIMITED`.
- Sending in an open conversation does not ask the gate; a blocked pair's conversation is
  `NOT_FOUND`.
- Retention purges only photo files; the export carries the recipient id.

## Log

- 2026-11-01 todo → in-progress (Nolan)
- 2026-11-01 in-progress → done (Nolan) in 14m: chats messages only on createConversation (CHA-123..126), calls/GIF/voice/icebreakers out; BP-1.13 list in Notes
