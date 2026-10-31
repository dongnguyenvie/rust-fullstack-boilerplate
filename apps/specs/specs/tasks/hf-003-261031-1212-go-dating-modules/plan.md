---
title: "HF-3 Go REST API: dating modules"
id: HF-3
kind: plan
priority: P0
owner:
specs: []
created: 2026-10-31
order: 3
---

# HF-3 Go REST API: dating modules

## Overview

The dating core moves to Go: profiles and photos, discovery, swipes and matches, chats and calls
with realtime over WebSocket, moderation and safety, subscriptions and entitlements. Behaviour is
unchanged; the code follows the conventions of [HF-2](../hf-002-261031-1159-go-rest-api/plan).

## Spec

`profile.md`, `discovery.md`, `matching.md`, `chat.md`, `safety.md`, `moderation.md`,
`subscriptions.md` in `apps/specs/specs/heart-flint/`, plus the parts of `admin.md` and
`notifications.md` they touch. Reference behaviour: the NestJS modules under `REF/src/modules/`
(`REF` = `/Users/nolan/Desktop/project-all/01-work/freelancer/heart-flint-workspace/heart-flint-platform/apps/api`, read-only).

## Design

- Binding: the *Design* of HF-2 (layout, layers, operations, errors, pages, events, realtime,
  consumer-declared interfaces, `internal/app/noop.go`, gates).
- Each phase owns its modules' folders; shared wiring is append-only (`internal/app/modules.go`,
  `noop.go` replacements for the interfaces it now provides, `apperror/codes.go`, `internal/enum`).
- Staff operations over a module's data (reports, photos review, appeals, verifications, ban list,
  promo codes, …) live in that module under `/v1/admin`, with `RequirePermission`; the module also
  provides the admin `MetricSource` and `UserDetailSection` implementations of HF-2.5.
- Events: each module publishes the topics its NestJS `*.events.ts` declares (same names), so the
  notifications listeners of HF-2.4 and the realtime hub receive them.
- Jobs: each module registers the `@jobs` lanes it owned in NestJS (`matches`, `discovery`,
  `chats`, `moderation`, …) as `queue` handlers and schedules.

## Phases

| Phase | Title | Area | Model | Brainstorm | Blocked by |
|---|---|---|---|---|---|
| [HF-3.1](./phase-01-profiles-photos) | API Go: profiles and photos | api | opus | yes | HF-2.1 |
| [HF-3.2](./phase-02-discovery-swipes-matches) | API Go: discovery, swipes, matches | api | opus | no | HF-2.1 |
| [HF-3.3](./phase-03-chats-calls) | API Go: chats and calls, realtime over WebSocket | api | opus | no | HF-2.1 |
| [HF-3.4](./phase-04-moderation-safety) | API Go: moderation and safety | api | sonnet | no | HF-2.1 |
| [HF-3.5](./phase-05-subscriptions) | API Go: subscriptions and entitlements | api | opus | no | HF-2.1 |
| [HF-3.6](./phase-06-tests-dating) | Tests: dating modules unit and HTTP tests | test | sonnet | no | HF-3.1, HF-3.2, HF-3.3, HF-3.4, HF-3.5, HF-3.7, HF-3.8, HF-3.9 |
| [HF-3.7](./phase-07-fix-spec-dis-38-still-describes) | Fix: Spec DIS-38 still describes Redis allowance windows and TEMPORARILY_UNAVAILABLE; Go counts allowances from swipes rows under the swiper lock | spec | haiku | no | — |
| [HF-3.8](./phase-08-fix-spec-chat-md-still-describes) | Fix: Spec chat.md still describes GraphQL subscriptions; the new operations setConversationViewing and matchConversation have no rule | spec | sonnet | no | — |
| [HF-3.9](./phase-09-fix-discovery-deck-is-always-empty) | Fix: Discovery deck is always empty: Viewer scans to_json arrays into jsonStrings, which gorm cannot parse (store.go:90 'unsupported data type: &[]'), so every member sees no cards | api | sonnet | no | — |
<!-- phases:end -->

## Success criteria

- [ ] Every GraphQL operation and subscription of the dating modules has its REST operation or
      realtime event in `openapi.yaml`.
- [ ] No no-op adapter left in `internal/app/noop.go` for an interface these modules provide.

## Out of scope

- Clients (HF-4).

## Open questions

- Image processing driver (HF-3.1 brainstorm: libvips via govips with cgo, or pure Go + an
  external HEIC decoder).
