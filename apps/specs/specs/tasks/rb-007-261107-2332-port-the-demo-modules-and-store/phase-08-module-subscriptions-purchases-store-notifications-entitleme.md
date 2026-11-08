---
title: "RB-7.8 Module subscriptions: purchases, store notifications, entitlements, reconcile"
id: RB-7.8
kind: phase
plan: RB-7
status: in-progress
area: rust
model: opus
brainstorm: no
priority: P1
owner: Nolan
branch: task/rb-7-8
blocked_by: [RB-7.1]
specs: [SUB-6, SUB-12, SUB-15]
created: 2026-11-07
updated: "2026-11-08"
order: 8
started: "2026-11-08"
started_at: "2026-11-08T06:37:31.770Z"
---

# RB-7.8 Module subscriptions: purchases, store notifications, entitlements, reconcile

Plan: [RB-7](./plan)

## Goal

`rb_mod_subscriptions` serves the five operations and the App Store / Google Play webhooks over `rb_infra_storeverify`, applies transactions to entitlements as Go, publishes `subscriptions.started` / `subscriptions.ended`, runs `subscriptions.expiry-sweep` and `subscriptions.reconcile`, listens to `users.purged`, and replaces the auth / users / admin subscription no-ops.

## Spec

SUB-6..18; SUMMARY.md principle 7; ENG-587, ENG-588, ENG-589.

## Files owned

- Create: `apps/rust-api/crates/modules/subscriptions/**`, `apps/rust-api/crates/modules/subscriptions_port/**`
- Create: `apps/rust-api/crates/app/src/modules/subscriptions.rs`
- Create: `apps/rust-api/crates/app/src/adapters/{subscriptions_users,subscriptions_admin}.rs`
- Modify: `apps/rust-api/crates/app/src/adapters/{auth_subscriptions,users_exports,admin_metrics,admin_users}.rs` (replace TODO(RB-7.8))
- Modify: `apps/rust-api/crates/app/src/lib.rs` or the Deps builder (build the store verifier from config, as Go `internal/app`)

## Go to mirror

- `apps/api/module/subscriptions/model/*.go`
- `apps/api/module/subscriptions/biz/{app_store,google_play,providers,apply_subscription,entitlements,subscriptions,store_notifications,expire_subscriptions,reconcile_subscriptions,on_user_purged,users_reads,metrics,admin_section,export,deps}.go`
- `apps/api/module/subscriptions/storage/*.go`
- `apps/api/module/subscriptions/transport/http/{verify_app_store_purchase,verify_play_purchase,my_subscription,subscription_products,restore_purchases,webhooks,schemas,routes}.go`
- `apps/api/module/subscriptions/{users_reads,export,module}.go`
- `apps/api/module/subscriptions/port/*.go`

## Operations, tables, jobs, events

- Ops: `verifyAppStorePurchase` POST /v1/subscriptions/app-store/purchases, `verifyPlayPurchase` POST /v1/subscriptions/play/purchases, `mySubscription` GET /v1/subscriptions/me, `subscriptionProducts` GET /v1/subscriptions/products, `restorePurchases` POST /v1/subscriptions/restore.
- Webhooks (not in OpenAPI): `POST /webhooks/app-store`, `POST /webhooks/google-play`.
- Tables: `store_transactions`, `entitlements`, `store_notifications`.
- Jobs: `subscriptions.expiry-sweep`, `subscriptions.reconcile` (crons as Go).
- Events: `subscriptions.started`, `subscriptions.ended`; listener `users.purged`.

## Steps

1. `pnpm gen rust:module subscriptions`; operations ×5; webhooks as plain routes; jobs ×2; events ×2; `pnpm gen rust:event users purged --listen subscriptions`.
2. Product catalog (`model/catalog.go`) and entitlement rules as Go; idempotent apply keyed by store transaction id; store notification dedupe as Go.
3. Webhook verification: App Store JWS through `rb_infra_storeverify`, Google Play Pub/Sub push token check as Go.
4. Replace every `TODO(RB-7.8)` slot (auth subscription reads, users export, admin metrics / detail).

Always: read the plan's *Design* and *Decisions*, `docs/rust-api-architecture.md` (*Port a Go module*) and the reference module `apps/rust-api/crates/modules/appconfig` first; run `pnpm generate` once so `apps/api/openapi.yaml` exists. Commit on the phase branch (`rust: <what>`, last line the phase id); `git merge plan/rb-7` (never rebase) before the final gate. No database, Docker or dev server. No real tests (ENG-441): each test you would write is a `#[ignore = "test ticket: <scenario>"]` stub next to the code and a line under *Tests needed* in Notes (unit / repo / http / job, file, scenario). Adapters (ENG-570, ENG-583): when the provider is on your base, write the real adapter in `crates/app/src/adapters/<consumer>_<provider>.rs`; otherwise a no-op that returns the neutral value with `// TODO(<provider phase id>)`; replace every `TODO(<this phase id>)` you find. A new library: widely used, never a pre-release, exact pin in `[workspace.dependencies]`, reason in Notes. Small additive edits outside *Files owned* (one `mod` line, one route line) go in Notes. `Cargo.lock` conflicts: take one side, run `cargo check`.

## Acceptance

- [ ] The five operations equal Go; webhook verification and catalog listed in Notes next to Go.

## Gates

- [ ] `pnpm gates:rust` (includes `pnpm --filter rust-api check:structure`).
- [ ] `pnpm check:rust-contract`: every operation of this phase is counted as served and equal to Go; none differs.
- [ ] `pnpm --filter rust-api check:enums` and `pnpm --filter rust-api check:schema-names`.
- [ ] Before done: merge `plan/rb-7` and run them again. Work left: `pnpm task status <id> blocked`, never done.

## Notes


## Log

- 2026-11-08 todo → in-progress (Nolan)
