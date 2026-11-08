---
title: "RB-7.10 Tests B: chat, moderation and subscription flows, jobs, events, store drivers"
id: RB-7.10
kind: phase
plan: RB-7
status: todo
area: test
model: sonnet
brainstorm: no
priority: P1
owner:
branch:
blocked_by: [RB-7.1, RB-7.2, RB-7.3, RB-7.4, RB-7.5, RB-7.6, RB-7.7, RB-7.8, RB-7.13]
specs: [CHA-1, MOD-16, SUB-12, ENG-588]
created: 2026-11-07
updated: "2026-11-08"
order: 10
---

# RB-7.10 Tests B: chat, moderation and subscription flows, jobs, events, store drivers

Plan: [RB-7](./plan)

## Goal

Flows (block hides, report → flag → queue → resolve → action → session revoked and socket closed, appeal, chat send → push / realtime → read → unsend, retention, purchase → entitlement → store notification → expiry) and the storeverify drivers behave like Go on the Rust app.

## Spec

CHA-1..127, SAF-1..41, MOD-12..90, PHO-1..12, SUB-6..18; ENG-587, ENG-588, ENG-589.

## Files owned

- Create: `apps/rust-api/crates/app/tests/demo_flows.rs`
- Create: `apps/rust-api/crates/infra/storeverify/tests/` (recorded signed payloads)
- Modify: test stubs in the five module crates and `rb_infra_storeverify`

## Operations, tables, jobs, events

- Jobs: `housekeeping.chats-retention`, `moderation.end-suspension`, `moderation.sweep-suspension`, `moderation.sweep-claims`, `subscriptions.expiry-sweep`, `subscriptions.reconcile`.
- Events: `safety.*` (4), `chats.*` (3), `moderation.actionTaken`, `subscriptions.started`, `subscriptions.ended`; listeners `chats.messageSent` → notifications, `moderation.actionTaken` → realtime, `users.purged` → safety / subscriptions.
- Webhooks: `/webhooks/app-store`, `/webhooks/google-play`.

## Steps

1. Safety and moderation: block, report with snapshot, auto-hide threshold, claim / release / sweep, resolve with a suspension, end-suspension job, ban list blocks sign-in (auth), appeal decided.
2. Chats: send with rate limits, push enqueued through the listener (viewing suppresses it), realtime event received on a socket, read state, unsend window, retention job removes old messages.
3. Subscriptions: verify purchase with the fake verifier, App Store webhook with a recorded signed notification (bad signature refused), Google Play push, expiry sweep and reconcile; storeverify drivers on recorded payloads (no network).
4. Every topic written in the use case transaction; listeners idempotent on replay.

Always: Docker only where it works (RB-1 notes: 01 mini-m4 or 04 lap-m2; a local Postgres on a 557xx port is fine); containers `rb-7-10-*`, removed after. Postgres is migrated with `pnpm --filter api db:migrate` (goose owns the schema, ENG-593), tests read `TEST_DATABASE_URL`. Fill the `#[ignore = "test ticket: …"]` stubs the implementation phases left (`grep -rn 'test ticket:' apps/rust-api/crates/modules`) and the *Tests needed* lines of their Notes before writing new files. A bug in implementation code becomes `pnpm task fix RB-7.10 "<wrong behaviour>" --area rust --test "<file::name>" --expected "…" --actual "…"`; never fix implementation code here; a wrong test is fixed here. Commit `test: <what>`, last line `RB-7.10`; merge `plan/rb-7` (never rebase) before the final gate.

## Acceptance

- [ ] Every flow, job, webhook and listener above has a test or a fix phase.

## Gates

- [ ] `pnpm --filter rust-api test` (DB suites on, `TEST_DATABASE_URL` set) passes; every remaining ignored test of this scope has a reason or a fix phase.
- [ ] `pnpm check:rust-contract`, `pnpm gates:rust`, `pnpm format:check`.
- [ ] Before done: merge `plan/rb-7` and run them again. Bugs open: `pnpm task status <id> blocked` (the fix phases are its blockers), never done.

## Notes


## Log

- 2026-11-08 waiting for RB-7.13 too
