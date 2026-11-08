---
title: "RB-5.6 Tests A: files, support, notifications contract parity, repositories on Postgres"
id: RB-5.6
kind: phase
plan: RB-5
status: in-progress
area: test
model: sonnet
brainstorm: no
priority: P1
owner: Nolan
branch: task/rb-5-6
blocked_by: [RB-5.1, RB-5.2, RB-5.3, RB-5.4, RB-5.5]
specs: [ENG-592, ENG-593]
created: 2026-11-07
updated: "2026-11-08"
order: 6
started: "2026-11-08"
started_at: "2026-11-08T06:58:09.754Z"
---

# RB-5.6 Tests A: files, support, notifications contract parity, repositories on Postgres

Plan: [RB-5](./plan)

## Goal

The 24 operations answer the same as Go on the same data, and every files / support / notifications repository passes on a goose-migrated Postgres.

## Spec

ENG-592, ENG-593, ENG-441.

## Files owned

- Create: test files under `apps/rust-api/crates/modules/{files,support,notifications}/tests/` where no stub exists
- Modify: `apps/rust-api/crates/app/tests/go_parity.rs` (cases of these tags)
- Modify: test stubs in `crates/modules/{files,support,notifications}*/**`
- Modify: `apps/rust-api/crates/kernel/testkit` (builders: additive)

## Operations, tables, jobs, events

- `pnpm check:rust-contract`: 24 operations served, 0 differing.
- Repositories: `files`, `support_requests`, `push_tokens`, `notification_preferences`, `marketing_consents`, `marketing_consent_events`, `email_suppressions`, `campaigns`, `campaign_deliveries`.

## Steps

1. Repository tests for every `infra/` method of the three modules.
2. Extend `go_parity.rs`: member reads (preferences, consent, support submit refusals) and staff reads (support queue, campaigns, audience) compared Go vs Rust.
3. HTTP tests per operation: success, problem codes, guard and RBAC refusals.

Always: Docker only where it works (RB-1 notes: 01 mini-m4 or 04 lap-m2; a local Postgres on a 557xx port is fine); containers `rb-5-6-*`, removed after. Postgres is migrated with `pnpm --filter api db:migrate` (goose owns the schema, ENG-593), tests read `TEST_DATABASE_URL`. Fill the `#[ignore = "test ticket: …"]` stubs the implementation phases left (`grep -rn 'test ticket:' apps/rust-api/crates/modules`) and the *Tests needed* lines of their Notes before writing new files. A bug in implementation code becomes `pnpm task fix RB-5.6 "<wrong behaviour>" --area rust --test "<file::name>" --expected "…" --actual "…"`; never fix implementation code here; a wrong test is fixed here. Commit `test: <what>`, last line `RB-5.6`; merge `plan/rb-5` (never rebase) before the final gate.

## Acceptance

- [ ] Every operation has an HTTP test and a parity case or a reason in Notes.

## Gates

- [ ] `pnpm --filter rust-api test` (DB suites on, `TEST_DATABASE_URL` set) passes; every remaining ignored test of this scope has a reason or a fix phase.
- [ ] `pnpm check:rust-contract`, `pnpm gates:rust`, `pnpm format:check`.
- [ ] `go_parity` run with `GO_API_PORT` and `RUST_API_PORT` set.
- [ ] Before done: merge `plan/rb-5` and run them again. Bugs open: `pnpm task status <id> blocked` (the fix phases are its blockers), never done.

## Notes


## Log

- 2026-11-08 todo → in-progress (Nolan)
