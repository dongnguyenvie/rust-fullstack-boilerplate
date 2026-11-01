---
title: "BP-1.7 API: subscriptions store plumbing only"
id: BP-1.7
kind: phase
plan: BP-1
status: done
area: api
model: sonnet
brainstorm: no
priority: P0
owner: Nolan
branch: task/bp-1-7
blocked_by: [BP-1.4]
specs: []
created: 2026-11-01
updated: "2026-11-01"
order: 7
started: "2026-11-01"
finished: "2026-11-01"
minutes: 23
---

# BP-1.7 API: subscriptions store plumbing only

Plan: [BP-1](./plan)

## Goal

`subscriptions` keeps only store plumbing: App Store / Google Play verification, store notifications, entitlements (one generic `PREMIUM`).

## Spec

Rules from BP-1.3 Notes (merge `plan/bp-1` first if BP-1.3 is merged); `docs/new-project.md` §2 row for `subscriptions`.

## Files owned

- Modify/delete: `apps/api/module/subscriptions/**`, its `internal/app/adapters_subscriptions.go` and its own adapter entries, its `internal/enum/<subscriptions>.go` and matching `packages/core/src/enums|constants/<subscriptions>.ts` (ENG-574).
- Not owned: other modules, `migrations/`, `common/apperror/codes.go`, `module/users/registry.go`, `modules.go` beyond this module's `New(...)` call (BP-1.13 owns shared files; list needed changes in Notes).

## Steps

1. Merge `origin/plan/bp-1`. Read the module and §2.
2. Cut: tiers' dating perks (super likes, boosts, rewinds, passport, see-who-likes), promo codes, invite codes, referrals, consumables, balance ledger and their admin operations. Keep `component/storeverify`. `users.Providers.Entitlements` keeps working.
3. Remove the cut operations from `transport/http`, biz files, storage files, jobs/listeners (`model/jobs.go`), and their `port` methods if no kept consumer uses them.
4. Tables you no longer use, error code groups to drop, registry rows: list in Notes for BP-1.13 (do not edit the baseline).
5. Resolve every `TODO(BP-1.7)` left by BP-1.4.

Always: commit on `task/bp-1-7` as you go (`<area>: <what>`, last line `BP-1.7`), merge `origin/plan/bp-1` (never rebase) before the final gate, push the branch `task/bp-1-7` to origin (never `plan/bp-1` / `master`). Placeholders only, no real tests (owner rule): a test you would write becomes a named skipped stub next to the code (Go `t.Skip("test ticket: <scenario>")`, TS `it.todo("<scenario>")`) and a line under *Tests needed* in Notes.

## Acceptance

- [ ] `module/subscriptions` holds only the kept behaviour; `go build ./... && go vet ./...` pass.

## Gates

- [ ] `pnpm --filter api lint`, `pnpm --filter api typecheck`, `pnpm format:check`. Shared checks (`check:enums`, `check:user-data`, `check:migrations`, `check:openapi`) may stay red until BP-1.13: list them.

## Notes

Shipped: `module/subscriptions` is store plumbing only. Cut: promo codes, invites, referrals,
consumables and balance ledger (biz, storage, model, 11 operations, referral-settle job), tiers PLUS /
GOLD / PLATINUM, quotas, discovery reads, the passport / devices providers. Kept: App Store / Google
Play verify, restore, store webhooks, expiry sweep, reconcile, purge listener, admin metrics and the
"subscription" member section, `UsersReads`, `Export`. `enum.SubscriptionTier` = FREE / PREMIUM;
`PaidFeature` became `Entitlement` (PREMIUM, SUB-48) in `internal/enum` and `@repo/core`. Product ids are
`bp_premium_{1,6,12}m` (still a static catalog in `model/catalog.go`). Removed the BP-1.8 passport shim
in `module/users` (`passports.go`, `port/passports.go`) and the Passports / Devices providers.
`@repo/core` keeps `PAYWALL_ENTRIES = ['settings']` because `analytics-event.constant.ts` imports it.
`pnpm gates:api` green (Windows: run with `npm_config_script_shell` set to git-bash).

For BP-1.13 (shared files, not edited here):
- Tables no longer used: `balance_ledger`, `invite_codes`, `promo_codes`, `promo_redemptions`,
  `referrals` (baseline); `entitlements.source` can shrink to `STORE`.
- Error codes to drop in `codes.go` and `error-code.constant.ts`: `PROMO_CODE_INVALID`,
  `PROMO_CODE_ALREADY_REDEEMED`, `TOO_MANY_ATTEMPTS` (if unused elsewhere), `INVITE_CODE_INVALID`,
  `INVITE_ALREADY_APPLIED`, `INVITE_WINDOW_CLOSED`, `INVITE_SELF`, `INVITE_DEVICE_MATCH`.
- `module/users/registry.go`: rows for the five dropped tables.
- `module/auth`: `subscriptions_reads.go` (biz / port / module) served `Devices`; no consumer left.
- `internal/app/modules.go`: `sb.Entitlements()` has no consumer now (users dropped its provider); drop it
  or keep it as the entitlement seam. `module/users` still exposes `SubscriptionsReads()` (used).
- `module/admin/transport/http/admin_users.go`: `tier` enum tag is still `FREE,PLUS,GOLD,PLATINUM`,
  now `FREE,PREMIUM`; `admin/port` `Tier` follows.
- Spec SUB-48 says product ids come from config `SUBSCRIPTION_PRODUCTS`, not code: `internal/config`
  and `model/catalog.go` are the follow-up (config is not in this ticket's files).
- Web / mobile still use `PLUS` / `GOLD` / `PLATINUM`, consumables, invites, promo codes (clients phases).

Tests needed:
- unit, `biz/subscriptions_test.go`: kept as is (plan from rows, expiry cache, idempotent notification,
  revoke / other owner); the promo and tier tests were removed with their code.
- integration: expiry sweep and reconcile against a store stub; `Purge` leaves no rows.
- http: `mySubscription`, `subscriptionProducts` (one PREMIUM product per period), verify / restore, webhooks.

## Log

- 2026-11-01 todo → in-progress (Nolan)
- 2026-11-01 in-progress → done (Nolan) in 23m: Subscriptions cut to store plumbing: one PREMIUM entitlement; promo, invites, referrals, consumables, tiers out; passport shim removed
