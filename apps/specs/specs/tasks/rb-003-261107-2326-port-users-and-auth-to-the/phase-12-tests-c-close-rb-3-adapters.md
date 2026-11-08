---
title: "RB-3.12 Tests C: close RB-3, adapters, boot, success criteria"
id: RB-3.12
kind: phase
plan: RB-3
status: todo
area: test
model: sonnet
brainstorm: no
priority: P1
owner:
branch:
blocked_by: [RB-3.10, RB-3.11, RB-3.15, RB-3.16]
specs: [ENG-441, ENG-570]
created: 2026-11-07
updated: "2026-11-08"
order: 12
---

# RB-3.12 Tests C: close RB-3, adapters, boot, success criteria

Plan: [RB-3](./plan)

## Goal

RB-3 is closed: tests A and B and every fix phase merged, no unexplained ignored test, every no-op adapter names a later phase, the Rust app boots single and cluster with users and auth, and the plan success criteria are ticked.

## Spec

ENG-441, ENG-570, ENG-592; plan *Success criteria*.

## Files owned

- Modify: test files only; plan *Success criteria* checkboxes in `plan.md`

## Steps

1. `grep -rn 'test ticket:' apps/rust-api/crates/modules/{users,auth}*`: each left has a reason, or becomes a fix phase.
2. `grep -rn 'TODO(RB-' apps/rust-api/crates/app/src/adapters`: each names a phase that is not done yet; one naming a done phase becomes a fix phase.
3. Boot `rb_bin_api` single (memory drivers, migrated Postgres) and sign in with email OTP end to end with curl; boot `rb_bin_api --worker=false` + `rb_bin_worker` (cluster, Redis) and run `users.purge-sweep` once.
4. `pnpm typecheck:all`, `pnpm gen:check`; tick the success criteria that hold, list the others with the reason.

Always: Docker only where it works (RB-1 notes: 01 mini-m4 or 04 lap-m2; a local Postgres on a 557xx port is fine); containers `rb-3-12-*`, removed after. Postgres is migrated with `pnpm --filter api db:migrate` (goose owns the schema, ENG-593), tests read `TEST_DATABASE_URL`. Fill the `#[ignore = "test ticket: …"]` stubs the implementation phases left (`grep -rn 'test ticket:' apps/rust-api/crates/modules`) and the *Tests needed* lines of their Notes before writing new files. A bug in implementation code becomes `pnpm task fix RB-3.12 "<wrong behaviour>" --area rust --test "<file::name>" --expected "…" --actual "…"`; never fix implementation code here; a wrong test is fixed here. Commit `test: <what>`, last line `RB-3.12`; merge `plan/rb-3` (never rebase) before the final gate.

## Acceptance

- [ ] Every success criterion is ticked or listed in Notes as open with the reason.

## Gates

- [ ] `pnpm --filter rust-api test` (DB suites on, `TEST_DATABASE_URL` set) passes; every remaining ignored test of this scope has a reason or a fix phase.
- [ ] `pnpm check:rust-contract`, `pnpm gates:rust`, `pnpm format:check`.
- [ ] `pnpm typecheck:all`, `pnpm gen:check`, `pnpm task check`.
- [ ] Before done: merge `plan/rb-3` and run them again. Bugs open: `pnpm task status <id> blocked` (the fix phases are its blockers), never done.

## Notes


## Log

- 2026-11-08 waiting for RB-3.15 too
