---
title: "HF-3.2 API Go: discovery, swipes, matches"
id: HF-3.2
kind: phase
plan: HF-3
status: done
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
finished: "2026-10-31"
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

- REST: `discoveryDeck` GET `/v1/discovery/deck`, `exploreDeck` GET `/discovery/explore/{theme}`,
  `topPicks` GET `/discovery/top-picks`, `myCardPreview` GET `/discovery/my-card`, `myBoost` /
  `activateBoost` GET / POST `/discovery/boost`, `dismissBoostSummary` POST
  `/discovery/boost/dismiss-summary`; `swipe` POST `/swipes`, `rewind` POST `/swipes/rewind`,
  `sentLikes` GET `/swipes/sent-likes`, `swipeLimits` GET `/swipes/limits`; `matches` GET `/matches`,
  `unseenMatches` GET `/matches/unseen`, `match` GET `/matches/{id}`, `markMatchSeen` / `unmatch` /
  `extendMatch` POST `/matches/{id}/seen|unmatch|extend`, `likesYou` GET `/likes-you`. Realtime
  `match.created` (to the first liker) and `match.removed` (both), documented on `/v1/realtime`.
- Profile cards: `discovery/port.PublicProfile{UserID, DistanceKm, Card json.RawMessage}` is what the
  three modules consume (`PublicProfiles(ctx, viewerID, ids)`); clients get the profiles card as
  `profile` / `other` (typed as any until HF-3.1 lands; switch to its schema then). `DeckCard` is
  `{ profile, superLikedYou }` (REF flattened it). TODO(HF-3.1): provide it, replace `noopProfiles` and
  `noopLikePreviews` (blurred main-photo URLs).
- Allowances (DIS-30..41) are counted from the `swipes` rows under the swiper advisory lock instead of
  Redis windows: same numbers (a rewound swipe is deleted, so it is refunded), no Redis, so the DIS-38
  `TEMPORARILY_UNAVAILABLE` path no longer exists. Spec DIS-38 needs a rewording (spec not owned here).
- Shared transaction: `discovery/port.WithTx` / `TxFrom`. The matcher joins the swipe transaction;
  HF-3.5 `Balances.Spend` / `Restore` must use `TxFrom(ctx)` so a rolled-back swipe or Boost gives the
  consumable back.
- No-ops added in `internal/app/noop.go`: `noopProfiles`, `noopLikePreviews` (HF-3.1), `noopBlocks`,
  `noopSwipeGuard` (HF-3.4), `noopEntitlements` (free tier: 50 likes / 12 h, 1 super like, 0 Boosts),
  `noopBalances` (HF-3.5).
- For HF-3.4 (safety, moderation): `matches.Module.Ender()` has `EndBetween` / `EndAllFor` (MAT-33,
  SAF-4); safety adds its deck exclusion with `discovery.WithExclusions`. Users events consumed:
  `users.deleted`, `users.purged` (`{ userId }`); chats: `chats.messageSent` (`{ matchId }`, MAT-61).
- PushGate (HF-2.4): the swipes / matches parts (match ended, super like rewound) are not implemented;
  the data is `matches` (`unmatched_at`) and `swipes` (row gone after a rewind).
- Listeners subscribe in `Jobs` only when given the real queue (not in the OpenAPI dump); with a shared
  PubSub driver and `cmd/worker` they would run in every process: revisit with the Redis drivers.
- Jobs: `discovery.top-picks` (cron `0 21 * * *` UTC = 04:00 Asia/Ho_Chi_Minh), `discovery.top-picks-batch`,
  `matches.expire` (delayed, id per expiry), `matches.expiry-sweep` (hourly, was
  `housekeeping.matches-expiry-sweep`).
- Admin: REF has no staff operations on swipes or matches; this phase adds the `SWIPES` (total + per
  action) and `MATCHES` metric sources and the `swipes` / `matches` user detail sections.
- Error extras of REF (`resetsAt`, `retryAfterSeconds`, `action`, `entitlement`) are problem `details`
  entries `{ location, value }`.

## Log

- 2026-10-31 todo → in-progress (task/hf-3-2)
- 2026-10-31 in-progress → done (task/hf-3-2): discovery (deck SQL, explore, top picks, boosts), swipes (quotas, rewind, sent likes) and matches (creation in the swipe tx, list, likes-you, unmatch, expiry, realtime) in Go; admin metrics and sections; no-ops for profiles, safety, subscriptions
