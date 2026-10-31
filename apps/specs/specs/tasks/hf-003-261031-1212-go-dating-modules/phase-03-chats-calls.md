---
title: "HF-3.3 API Go: chats and calls, realtime over WebSocket"
id: HF-3.3
kind: phase
plan: HF-3
status: in-progress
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

- [ ] Each of the 7 GraphQL subscriptions has a realtime event type; each chat operation has REST.

## Gates

- [ ] The gates of [HF-2](../hf-002-261031-1159-go-rest-api/plan) *Gates of every API phase* (with the HF-2.6 checks).
      No tests, DB or server.

## Notes

- From HF-2.1 / HF-2.2 (coordinator): `component/realtime` authenticates by header or a `token` query parameter; ENG-37 requires the first message or `Sec-WebSocket-Protocol`, never the query string. Fix the component (allowed for this) and note it.

## Log

- 2026-10-31 todo → in-progress (task/hf-3-3)
