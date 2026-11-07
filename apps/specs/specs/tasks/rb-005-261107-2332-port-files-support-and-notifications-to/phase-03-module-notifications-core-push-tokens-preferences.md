---
title: "RB-5.3 Module notifications core: push tokens, preferences, push delivery, receipts, listeners"
id: RB-5.3
kind: phase
plan: RB-5
status: todo
area: rust
model: opus
brainstorm: no
priority: P1
owner:
branch:
blocked_by: [RB-3.12]
specs: [NTF-1, NTF-7, NTF-13]
created: 2026-11-07
updated: 2026-11-07
order: 3
---

# RB-5.3 Module notifications core: push tokens, preferences, push delivery, receipts, listeners

Plan: [RB-5](./plan)

## Goal

`rb_mod_notifications` serves `registerPushToken`, `unregisterPushToken`, `notificationPreferences`, `updateNotificationPreferences`; the push request API (gate by preferences, enqueue `notifications.push`) other modules call; jobs `notifications.push`, `notifications.receipts`, `notifications.purge-stale-tokens`; listeners on `auth.signedOut`, `auth.signedOutEverywhere`, `users.deleted`, `users.purged`.

## Spec

NTF-1..15; ENG-588 (retries), ENG-589 (listeners), ENG-587 (`rb_infra_push`).

## Files owned

- Create: `apps/rust-api/crates/modules/notifications/**`, `apps/rust-api/crates/modules/notifications_port/**` (`pnpm gen rust:module notifications`)
- Create: `apps/rust-api/crates/app/src/modules/notifications.rs`
- Create: `apps/rust-api/crates/app/src/adapters/notifications_users.rs`
- Modify: `apps/rust-api/crates/app/src/adapters/users_exports.rs` (replace TODO(RB-5.3) slot)
- Modify: `apps/rust-api/crates/app/src/adapters/admin_*.rs` (replace TODO(RB-5.3) if RB-4 is on the base)

## Go to mirror

- `apps/api/module/notifications/model/{push_token,preferences,push_text,events,jobs,constants,errors}.go`
- `apps/api/module/notifications/biz/{register_push_token,unregister_push_token,get_preferences,update_preferences,push_gate,push_queue,deliver_push,check_receipts,purge_stale_tokens,on_signed_out,on_user_gone,on_user_purged,deps}.go`
- `apps/api/module/notifications/storage/{push_tokens,preferences,store}.go`
- `apps/api/module/notifications/transport/http/{register_push_token,unregister_push_token,notification_preferences,update_notification_preferences,schemas,routes}.go`
- `apps/api/module/notifications/module.go` (jobs, retries, listeners)

## Operations, tables, jobs, events

- Ops: `registerPushToken` POST /v1/push-tokens, `unregisterPushToken` DELETE /v1/push-tokens, `notificationPreferences` GET /v1/notification-preferences, `updateNotificationPreferences` PATCH /v1/notification-preferences.
- Tables: `push_tokens`, `notification_preferences`.
- Jobs: `notifications.push` (5 attempts, 10 s backoff), `notifications.receipts`, `notifications.purge-stale-tokens` (cron as Go).
- Listeners: `auth.signedOut`, `auth.signedOutEverywhere`, `users.deleted`, `users.purged` (`pnpm gen rust:event auth signedOut --listen notifications` adds only the listener when the topic exists: check, else add `on_*` by hand at the `// gen:jobs` marker).

## Steps

1. `pnpm gen rust:module notifications`; operations ×4; jobs ×3 (rename to the Go names; retries and backoff from `module.go`).
2. Push gate: category → preference key and quiet rules as `push_gate.go`; push text keys localized as `push_text.go` (EN / VI from `packages/core` or the Go table).
3. Delivery through `deps.push` (`rb_infra_push`, Expo driver): ticket ids stored for receipts; invalid tokens dropped as Go.
4. Listeners idempotent (ENG-589): sign-out drops the session token; deleted / purged drop the member rows.
5. `notifications_port`: `PushRequest` DTO and categories other modules send; `NotificationsProvider::send_push(conn, req)` enqueues in the caller transaction.

Always: read the plan's *Design* and *Decisions*, `docs/rust-api-architecture.md` (*Port a Go module*) and the reference module `apps/rust-api/crates/modules/appconfig` first; run `pnpm generate` once so `apps/api/openapi.yaml` exists. Commit on the phase branch (`rust: <what>`, last line the phase id); `git merge plan/rb-5` (never rebase) before the final gate. No database, Docker or dev server. No real tests (ENG-441): each test you would write is a `#[ignore = "test ticket: <scenario>"]` stub next to the code and a line under *Tests needed* in Notes (unit / repo / http / job, file, scenario). Adapters (ENG-570, ENG-583): when the provider is on your base, write the real adapter in `crates/app/src/adapters/<consumer>_<provider>.rs`; otherwise a no-op that returns the neutral value with `// TODO(<provider phase id>)`; replace every `TODO(<this phase id>)` you find. A new library: widely used, never a pre-release, exact pin in `[workspace.dependencies]`, reason in Notes. Small additive edits outside *Files owned* (one `mod` line, one route line) go in Notes. `Cargo.lock` conflicts: take one side, run `cargo check`.

## Acceptance

- [ ] The four operations equal Go; job names, retries and push categories listed in Notes next to Go.

## Gates

- [ ] `pnpm gates:rust` (includes `pnpm --filter rust-api check:structure`).
- [ ] `pnpm check:rust-contract`: every operation of this phase is counted as served and equal to Go; none differs.
- [ ] `pnpm --filter rust-api check:enums` and `pnpm --filter rust-api check:schema-names`.
- [ ] Before done: merge `plan/rb-5` and run them again. Work left: `pnpm task status <id> blocked`, never done.

## Notes

- The generator adds one line to `crates/app/src/modules/mod.rs` and the dependency in `rb_app`; RB-5.1 runs beside this phase: list the lines here, the coordinator merges both.


## Log
