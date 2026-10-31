---
title: "HF-3.2 API Go: discovery, swipes, matches"
id: HF-3.2
kind: phase
plan: HF-3
status: in-progress
area: api
model: opus
brainstorm: no
priority: P0
owner: task/hf-3-2
branch: plan/hf-2
blocked_by: [HF-2.1]
specs: []
created: 2026-10-31
updated: "2026-10-31"
order: 2
started: "2026-10-31"
---

# HF-3.2 API Go: discovery, swipes, matches

Plan: [HF-3](./plan)

## Goal

Modules `discovery`, `swipes` and `matches` serve the deck, likes, super likes, rewinds, boosts,
top picks, explore, matches list and unmatch of `discovery.md` and `matching.md`.

## Spec

`discovery.md`, `matching.md`. Reference: `REF/src/modules/{discovery,swipes,matches}/**`
(`deck.query.ts` for the deck SQL, the cursors, the quota rules).

## Files owned

- Create: `apps/api/module/{discovery,swipes,matches}/**`.
- Modify (append only): `internal/app/modules.go`, `internal/app/noop.go`, `common/apperror/codes.go`,
  `internal/enum`.

## Steps

1. `discovery`: deck query (port the SQL of `deck.query.ts`, geo distance, filters, passport,
   exclusions), cursors, explore and top picks, schedules of its `@jobs` lane.
2. `swipes`: like / pass / super like / rewind with daily quotas from entitlements (consumer-declared
   `Entitlements` interface, no-op = free tier until HF-3.5), idempotency, concurrency-safe match
   detection (unique constraint + transaction, as REF does).
3. `matches`: create on mutual like, publish the match event (realtime + notifications), list with
   previews, unmatch, its `@jobs` lane.
4. Admin operations, metric sources (swipes, matches), user detail sections.

## Acceptance

- [ ] Every GraphQL operation and the `MatchCreated` subscription map to REST / realtime events.

## Gates

- [ ] The gates of [HF-2](../hf-002-261031-1159-go-rest-api/plan) *Gates of every API phase* (with the HF-2.6 checks).
      No tests, DB or server.

## Notes

## Log

- 2026-10-31 todo → in-progress (task/hf-3-2)
