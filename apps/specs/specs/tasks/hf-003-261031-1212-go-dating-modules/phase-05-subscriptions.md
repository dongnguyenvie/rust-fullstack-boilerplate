---
title: "HF-3.5 API Go: subscriptions and entitlements"
id: HF-3.5
kind: phase
plan: HF-3
status: in-progress
area: api
model: opus
brainstorm: no
priority: P0
owner: task/hf-3-5
branch: plan/hf-2
blocked_by: [HF-2.1]
specs: []
created: 2026-10-31
updated: "2026-10-31"
order: 5
started: "2026-10-31"
---

# HF-3.5 API Go: subscriptions and entitlements

Plan: [HF-3](./plan)

## Goal

Module `subscriptions` verifies App Store and Google Play purchases, handles their server
notifications, grants entitlements, tiers, consumables, promo codes and invites, and provides the
`Entitlements` interface the other modules consume.

## Spec

`subscriptions.md` (SUMMARY.md principle 7: money only through the stores). Reference:
`REF/src/modules/subscriptions/**`, `REF/src/modules/@core/entitlements/**`.

## Files owned

- Create: `apps/api/module/subscriptions/**`, `apps/api/component/storebilling/` (interface +
  `appstore/` App Store Server API with signed JWS verification against `APP_STORE_ROOT_CERTS`,
  `googleplay/` Android Publisher API + Pub/Sub push auth).
- Modify (append only): `internal/app/modules.go`, `internal/app/noop.go` (remove the entitlements
  no-op), `common/apperror/codes.go`, `internal/enum`.

## Steps

1. `storebilling` drivers (`APP_STORE_*`, `GOOGLE_PLAY_*`), idempotent notification handling.
2. Entitlements: tiers, quotas used by swipes / discovery, consumables (boosts, super likes),
   expiry schedules.
3. Promo codes and invites (member redeem, admin manage), revenue metric source, user detail section.

## Acceptance

- [ ] Every GraphQL operation of `subscriptions` has a REST operation; webhooks verify signatures.

## Gates

- [ ] The gates of [HF-2](../hf-002-261031-1159-go-rest-api/plan) *Gates of every API phase* (with the HF-2.6 checks).
      No tests, DB or server.

## Notes

## Log

- 2026-10-31 todo → in-progress (task/hf-3-5)
