---
title: "RB-4.6 Tests A: admin contract parity with Go, repositories on Postgres"
id: RB-4.6
kind: phase
plan: RB-4
status: blocked
area: test
model: sonnet
brainstorm: no
priority: P1
owner: Nolan
branch: task/rb-4-6
blocked_by: [RB-4.1, RB-4.2, RB-4.3, RB-4.4, RB-4.5, RB-4.9, RB-4.10, RB-4.11]
specs: [ENG-592, ENG-593]
created: 2026-11-07
updated: "2026-11-08"
order: 6
started: "2026-11-08"
rerun: yes
minutes: 4
---

# RB-4.6 Tests A: admin contract parity with Go, repositories on Postgres

Plan: [RB-4](./plan)

## Goal

The 22 admin operations answer the same as Go on the same data and every admin / appconfig repository passes on a goose-migrated Postgres.

## Spec

ENG-592, ENG-593, ENG-441; ADM-15..22.

## Files owned

- Create: test files under `apps/rust-api/crates/modules/admin/tests/` where no stub exists
- Modify: `apps/rust-api/crates/app/tests/go_parity.rs` (admin cases)
- Modify: test stubs in `crates/modules/{admin,admin_port,appconfig}/**`
- Modify: `apps/rust-api/crates/kernel/testkit` (staff account / session builders: additive)

## Operations, tables, jobs, events

- `pnpm check:rust-contract`: 22 admin operations served, 0 differing.
- Repositories: `admin_accounts`, `admin_sessions`, `admin_recovery_codes`, `admin_audit_events`, `daily_metrics`, `app_configs`, `legal_documents`.

## Steps

1. Repository tests for every `infra/` method of admin and the appconfig admin writes.
2. Extend `go_parity.rs` with a seeded staff account per role: every read operation, and RBAC refusals, compared Go vs Rust; a Go staff token accepted by Rust and back.
3. HTTP tests per operation: success, problem codes, RBAC matrix (each role × each operation).

Always: Docker only where it works (RB-1 notes: 01 mini-m4 or 04 lap-m2; a local Postgres on a 557xx port is fine); containers `rb-4-6-*`, removed after. Postgres is migrated with `pnpm --filter api db:migrate` (goose owns the schema, ENG-593), tests read `TEST_DATABASE_URL`. Fill the `#[ignore = "test ticket: …"]` stubs the implementation phases left (`grep -rn 'test ticket:' apps/rust-api/crates/modules`) and the *Tests needed* lines of their Notes before writing new files. A bug in implementation code becomes `pnpm task fix RB-4.6 "<wrong behaviour>" --area rust --test "<file::name>" --expected "…" --actual "…"`; never fix implementation code here; a wrong test is fixed here. Commit `test: <what>`, last line `RB-4.6`; merge `plan/rb-4` (never rebase) before the final gate.

## Acceptance

- [ ] Every operation has an HTTP test and a parity case or a reason in Notes.

## Gates

- [ ] `pnpm --filter rust-api test` (DB suites on, `TEST_DATABASE_URL` set) passes; every remaining ignored test of this scope has a reason or a fix phase.
- [ ] `pnpm check:rust-contract`, `pnpm gates:rust`, `pnpm format:check`.
- [ ] `go_parity` run with `GO_API_PORT` and `RUST_API_PORT` set.
- [ ] Before done: merge `plan/rb-4` and run them again. Bugs open: `pnpm task status <id> blocked` (the fix phases are its blockers), never done.

## Notes

- RB-4.9 closed as a wrong ticket: the Rust job kinds follow ENG-102 (`admin.metrics-daily`, `admin.metrics-backfill`). The job-kind grep against Go must NOT be written: Go's dotted names violate ENG-102 and the two APIs share no queue store.

## Log

- 2026-11-08 waiting for RB-4.9 too
- 2026-11-08 waiting for RB-4.10 too
- 2026-11-08 todo → in-progress (Nolan)
- 2026-11-08 in-progress → blocked (Nolan): waiting for RB-4.11
- 2026-11-08 blocked → blocked (Nolan): Partly done: 12 HTTP tests over the 22 operations incl. RBAC matrix, plus unit tests for totp/secrets/rbac/metrics rules, all passing on Postgres. Left for a follow-up test ticket: go_parity admin cases (GO_API_PORT/RUST_API_PORT not run here), repository/job tests (daily_metrics, audit_events, staff_accounts, metrics jobs, initial_backfill, invite_mail, validator, lib.rs) - those stubs stay ignored with 'not covered yet'; LAST_ADMIN is unreachable over HTTP (actor is always another active admin; SELF_CHANGE comes first) so needs a use-case test. RB-4.11 was filed for a compile break that plan/rb-3 fixed; cancelled. check:rust-contract could not run (check-contract.mjs reads a null doc). Docker was down: used a local Homebrew Postgres.
