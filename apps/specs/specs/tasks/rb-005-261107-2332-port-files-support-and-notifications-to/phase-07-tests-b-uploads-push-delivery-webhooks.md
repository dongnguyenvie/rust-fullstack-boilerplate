---
title: "RB-5.7 Tests B: uploads, push delivery, webhooks, campaign jobs, listeners"
id: RB-5.7
kind: phase
plan: RB-5
status: blocked
area: test
model: sonnet
brainstorm: no
priority: P1
owner: Nolan
branch: task/rb-5-7
blocked_by: [RB-5.1, RB-5.2, RB-5.3, RB-5.4, RB-5.5, RB-5.10, RB-5.11]
specs: [ENG-342, NTF-1, MKT-14, ENG-588]
created: 2026-11-07
updated: "2026-11-08"
order: 7
started: "2026-11-08"
rerun: yes
minutes: 21
---

# RB-5.7 Tests B: uploads, push delivery, webhooks, campaign jobs, listeners

Plan: [RB-5](./plan)

## Goal

Upload → confirm → attach / cleanup, push gate → delivery → receipts → stale purge, the three email webhooks, campaign dispatch / send, support mail and the four listeners behave like Go on the Rust app.

## Spec

ENG-342, NTF-1..15, MKT-1..20, APP-15..20; ENG-588, ENG-589.

## Files owned

- Create: `apps/rust-api/crates/app/tests/files_support_notifications_flows.rs`
- Modify: test stubs in `crates/modules/{files,support,notifications}/**`
- Modify: `apps/rust-api/crates/kernel/testkit` (fake push capture, fake S3 / memory storage, SNS signed sample: additive)

## Operations, tables, jobs, events

- Jobs: `files.cleanup-orphans`, `support.mail`, `notifications.push`, `notifications.receipts`, `notifications.purge-stale-tokens`, `marketing.dispatch`, `marketing.send`.
- Listeners: `auth.signedOut`, `auth.signedOutEverywhere`, `users.deleted`, `users.purged`.
- Webhooks: `/email/unsubscribe`, `/email/events`, `/email/events/ses`.

## Steps

1. Uploads on the memory storage driver: presign, put, confirm, attach through the provider, cleanup removes unattached past the Go age.
2. Push: gate by preferences, `notifications.push` retries 5 times with backoff on a failing fake, receipts drop invalid tokens, purge removes stale ones.
3. Webhooks: a Go-signed unsubscribe link, provider bounce / complaint events → suppression, SNS confirmation and a signed notification (bad signature refused).
4. Campaign: schedule → dispatch → send to consenting members only; cancel stops pending deliveries.
5. Listeners: publish each topic through the outbox and assert the rows (idempotent on replay).

Always: Docker only where it works (RB-1 notes: 01 mini-m4 or 04 lap-m2; a local Postgres on a 557xx port is fine); containers `rb-5-7-*`, removed after. Postgres is migrated with `pnpm --filter api db:migrate` (goose owns the schema, ENG-593), tests read `TEST_DATABASE_URL`. Fill the `#[ignore = "test ticket: …"]` stubs the implementation phases left (`grep -rn 'test ticket:' apps/rust-api/crates/modules`) and the *Tests needed* lines of their Notes before writing new files. A bug in implementation code becomes `pnpm task fix RB-5.7 "<wrong behaviour>" --area rust --test "<file::name>" --expected "…" --actual "…"`; never fix implementation code here; a wrong test is fixed here. Commit `test: <what>`, last line `RB-5.7`; merge `plan/rb-5` (never rebase) before the final gate.

## Acceptance

- [ ] Every flow, job, webhook and listener above has a test or a fix phase.

## Gates

- [ ] `pnpm --filter rust-api test` (DB suites on, `TEST_DATABASE_URL` set) passes; every remaining ignored test of this scope has a reason or a fix phase.
- [ ] `pnpm check:rust-contract`, `pnpm gates:rust`, `pnpm format:check`.
- [ ] Before done: merge `plan/rb-5` and run them again. Bugs open: `pnpm task status <id> blocked` (the fix phases are its blockers), never done.

## Notes


## Log

- 2026-11-08 waiting for RB-5.10 too
- 2026-11-08 todo → in-progress (Nolan)
- 2026-11-08 in-progress → blocked (Nolan): waiting for RB-5.11
