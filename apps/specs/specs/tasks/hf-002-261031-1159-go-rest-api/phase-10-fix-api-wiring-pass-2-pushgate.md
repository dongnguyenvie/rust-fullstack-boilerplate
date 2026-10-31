---
title: "HF-2.10 Fix: API wiring pass 2: PushGate, safety members / matches / conversations / swipes / snapshot, admin user index report / flag filters and users ExportSources are still no-ops"
id: HF-2.10
kind: phase
plan: HF-2
status: done
area: api
model: opus
brainstorm: no
priority: P0
owner: task/hf-2-10
branch: plan/hf-2
blocked_by: []
fixes: HF-2.7
specs: []
created: 2026-10-31
updated: "2026-10-31"
order: 10
started: "2026-10-31"
finished: "2026-10-31"
---

# HF-2.10 Fix: API wiring pass 2: PushGate, safety members / matches / conversations / swipes / snapshot, admin user index report / flag filters and users ExportSources are still no-ops

Plan: [HF-2](./plan) · found by [HF-2.7](./phase-07-tests-foundation)

## Bug

- Failing test: none (wiring gap found by reading `internal/app/noop.go`; no test covers it yet)
- Expected: every no-op in internal/app/noop.go whose provider module exists is replaced by an adapter onto a (new, additive) port of that module; pushes are sent under the quiet rules of notifications.md
- Actual: noopPushGate skips every push; safety cannot see members, matches, conversations, swipes; admin user search ignores report / flag filters; data export lacks other modules' sections (HF-2.8 Notes)

## Files owned

- Modify: `apps/api/internal/app/{modules,noop,wiring}.go`; new `internal/app/{push_gate,safety,admin_index,export}.go`
- Additive ports and their storage: `module/matches/port` (new), `module/chats/port`, `module/swipes/port/reads.go`,
  `module/moderation/port`, `module/photos/port`, `module/profiles/port`; `export.go` (module, `biz`, `storage`) in
  profiles, photos, matches, chats, swipes, safety, subscriptions

## Steps

1. Reproduce from the failing test above (read it; run only that test if it is quick).
2. Fix the implementation code, never the test; a wrong test goes in *Notes* for HF-2.7.

## Gates

- [x] `pnpm --filter api format`, `format:check`, `lint`, `typecheck`, `check:structure`; `pnpm lint:names`

## Notes

- Coordinator: read the *Notes* and the `internal/app/wiring.go` of HF-2.8 first
  (`phase-08-fix-foundation-wiring-gaps-admin-invite.md`). PushGate: the quiet rules of
  `notifications.md` (REF `notifications` push gate reads members, blocks, matches, chats, calls,
  swipes, verification); give each owning module an additive `port` method and compose the gate in
  `internal/app`. Owned: `internal/app/**`, additive methods in any `module/*/port` and their
  `storage`, no change to operation ids, paths or schemas (two client phases generate from
  `openapi.yaml`). Gates: the Go gates of HF-2 plus `lint:names`.

## Log

- 2026-10-31 todo → in-progress (task/hf-2-10)
- 2026-10-31 in-progress → done (task/hf-2-10): Shipped: notifications PushGate in internal/app (quiet rules of notifications.md over users, safety blocks, new matches port, chats conversation/call/presence/unread, swipes reads, moderation verification outcome); safety Matches / Conversations / Swipes / Snapshot adapters (matches port EndBetween/EndedSince, chats OfPair/LastMessages, swipes LikeStats/SwipersSince, profiles ProfileText, photos LivePhotos); admin user search report-id / flagged / open-report filters from moderation; users ExportSources (profile, photos + originals, matches, messages, swipes, blocks/reports, subscriptions). noop.go keeps only latePassports. No operation id, path or schema changed.
