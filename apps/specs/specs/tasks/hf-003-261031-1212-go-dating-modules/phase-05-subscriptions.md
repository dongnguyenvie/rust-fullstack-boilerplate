---
title: "HF-3.5 API Go: subscriptions and entitlements"
id: HF-3.5
kind: phase
plan: HF-3
status: done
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
finished: "2026-10-31"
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

- Store drivers live in `component/storeverify` (coordinator: the interface already existed),
  not a new `component/storebilling`. Its stub `Verifier` became `Stores{AppStore, GooglePlay}`;
  so `internal/platform/deps.go` (`Deps.Stores` type) and `internal/app/deps.go` (`newStores`,
  replacing `noopStores`) changed too, outside *Files owned*.
- App Store JWS: x5c chain to an `APP_STORE_ROOT_CERTS` root, Apple marker OIDs, ES256
  signature, bundle id and environment. No OCSP revocation check (the Apple library's online
  checks).
- Webhooks are Gin routes `POST /v1/webhooks/app-store` and `/v1/webhooks/google-play` (outside
  the OpenAPI document, like the email webhooks). `GOOGLE_PLAY_PUBSUB_AUDIENCE` must be the `/v1`
  URL; the `.env.example` comment still says `/webhooks/google-play`.
- DIS-115: subscriptions calls the users module's `Passports.ClearPassport` when the last paid
  plan ends (late-bound in `internal/app/noop.go` `latePassports`, since users needs
  subscriptions' entitlements first) and still publishes `subscriptions.started` / `.ended`.
- `internal/app/noop.go`: `noopStore`, `noopEntitlements`, `noopBalances` removed;
  `adminUserIndex` answers the tier filter from subscriptions and keeps the no-op for the
  report / flag filters (HF-3.4).
- Plan catalog (`TIER_ENTITLEMENTS`, `TIER_QUOTAS`, products, packs, invite numbers) is mirrored
  in `module/subscriptions/model/catalog.go`; `check:enums` does not compare constants.
- Promo code audit rows are written by `audit.Writer`, outside the promo transaction.
- ACTIVE_SUBSCRIPTIONS ranks PLATINUM above GOLD (the NestJS query only ranked GOLD and PLUS).

## Log

- 2026-10-31 todo → in-progress (task/hf-3-5)
- 2026-10-31 in-progress → done (task/hf-3-5): subscriptions module (15 REST ops, App Store / Play webhooks, jobs, admin metrics and section) and storeverify App Store / Google Play drivers; entitlements and balances replace the no-ops
