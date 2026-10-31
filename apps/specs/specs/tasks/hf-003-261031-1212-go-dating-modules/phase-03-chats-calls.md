---
title: "HF-3.3 API Go: chats and calls, realtime over WebSocket"
id: HF-3.3
kind: phase
plan: HF-3
status: done
area: api
model: opus
brainstorm: no
priority: P0
owner: task/hf-3-3
branch: plan/hf-2
blocked_by: [HF-2.1]
specs: []
created: 2026-10-31
updated: "2026-10-31"
order: 3
started: "2026-10-31"
finished: "2026-10-31"
---

# HF-3.3 API Go: chats and calls, realtime over WebSocket

Plan: [HF-3](./plan)

## Goal

Module `chats` serves conversations per match, messages (text, photo, voice, GIF), reactions,
typing, read receipts, the spam / offensive-text classifier and LiveKit calls, with every former
GraphQL subscription delivered as a realtime event on `GET /v1/realtime`.

## Spec

`chat.md`. Reference: `REF/src/modules/chats/**` (classifier, providers, call constants).

## Files owned

- Create: `apps/api/module/chats/**`, `apps/api/module/realtime/**` (the member-facing
  `/v1/realtime` operation, auth, subscriptions per member, event `oneOf` components).
- Modify (append only): `internal/app/modules.go`, `internal/app/noop.go`, `common/apperror/codes.go`,
  `internal/enum`, `component/realtime` only to fix a bug (note it).

## Steps

1. `realtime` module: WebSocket upgrade with member auth (token in the first message or the
   `Sec-WebSocket-Protocol`, not the query string), heartbeat, per-member fan-out over `pubsub`;
   documents its events as OpenAPI components (`oneOf` response) for client codegen.
2. `chats`: conversations, messages and media via `files`, voice notes, GIFs (`GIPHY_API_KEY`),
   reactions, typing (throttled through `cache`), read receipts, block / unmatch effects, classifier
   (`OFFENSIVE_TEXT_*`), its `@jobs` lane.
3. Calls: LiveKit tokens (`LIVEKIT_*`, `github.com/livekit/server-sdk-go`), call state events.
4. Admin operations, metric sources (messages), user detail sections.

## Acceptance

- [x] Each of the 7 GraphQL subscriptions has a realtime event type; each chat operation has REST.

## Gates

- [x] The gates of [HF-2](../hf-002-261031-1159-go-rest-api/plan) *Gates of every API phase* (with the HF-2.6 checks).
      No tests, DB or server.

## Notes

- `component/realtime` fix (ENG-37): the hub selects the subprotocol `heartflint.realtime.v1`; a
  browser offers it beside `bearer.<access token>` in `Sec-WebSocket-Protocol`. The query-string
  token is gone: `middleware.GinMemberAuthWS` removed, and `internal/app/http.go` no longer mounts
  `/v1/realtime` (`registerRealtime` removed, `NewHTTP` lost its `hub` argument, `app.go` updated);
  `module/realtime` mounts and documents it (101 response: an inline `oneOf` of event envelopes, so
  matches still appends its two). First-message auth is not implemented (ENG-37 allows either).
- `module/realtime` is listed in `modules.go` before `matches` on purpose (matches documents its
  events on the realtime operation at registration).
- Event types follow ENG-38: `messageAdded`, `messageUnsent`, `typingChanged`, `conversationRead`,
  `callChanged`; matches still uses `match.created` / `match.removed` (not ENG-38 camelCase).
- New operation `setConversationViewing` (`PUT /v1/conversations/{id}/viewing`, refreshed every
  30 s) replaces the viewing presence the `typingChanged` subscription kept (CHA-16, NTF-2); and
  `matchConversation` (`GET /v1/matches/{id}/conversation`) gives the MAT-21 fields. chat.md
  (CHA-13, CHA-16, CHA-45, CHA-92, CHA-118 and the call table) still describes GraphQL
  subscriptions: a spec phase should rewrite them for REST + realtime.
- Typing is throttled through `cache`: refreshes within 2.5 s only extend the key.
- No staff operations: NestJS chats has none; admin gets the `MESSAGES` / `FIRST_MESSAGES`
  MetricSource and a `chat` UserDetailSection (wired in `modules.go`).
- Ports: `chats/port.Chats` (ResolvePhoto for moderation; IsViewing, UnreadMessages, CallRinging
  for the notifications PushGate; MatchSummary for matches). Not wired into `noopPushGate` (it spans
  several modules). Events published: `chats.messageSent`, `chats.spamSuspected`,
  `chats.photoPending`, `chats.sentAnyway`, `chats.callRinging`, `chats.callMissed`; consumed:
  `matches.created`, `matches.unmatched`.
- No-op left: `noopBlocks` (TODO HF-3.4). Profiles are wired (`pr.Port()`). Storage reads `users`,
  `matches`, `profiles` and `files` directly (read only) instead of the users port.
- PRO-70..74 not moved to `common/validate`: NestJS chats applies no contact-info rule (CHA-52
  inserts profile text as written), so chats does not need them.
- New dependency `github.com/livekit/server-sdk-go/v2` (+ `livekit/protocol`); `go.mod`/`go.sum`
  changed. `golang.org/x/text` became direct.

- From HF-2.1 / HF-2.2 (coordinator): `component/realtime` authenticates by header or a `token` query parameter; ENG-37 requires the first message or `Sec-WebSocket-Protocol`, never the query string. Fix the component (allowed for this) and note it.

## Log

- 2026-10-31 todo → in-progress (task/hf-3-3)
- 2026-10-31 in-progress → done (task/hf-3-3): chats (conversations, messages text/photo/GIF/voice, unsend, read, typing, viewing, icebreakers, classifier, limits, retention, LiveKit calls) and realtime module (WS /v1/realtime, subprotocol auth, 7 events oneOf)
