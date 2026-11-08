---
title: "RB-4.8 Tests C: close RB-4, adapters, boot, success criteria"
id: RB-4.8
kind: phase
plan: RB-4
status: todo
area: test
model: haiku
brainstorm: no
priority: P1
owner:
branch:
blocked_by: [RB-4.6, RB-4.7, RB-4.15]
specs: [ENG-441, ENG-570]
created: 2026-11-07
updated: "2026-11-08"
order: 8
---

# RB-4.8 Tests C: close RB-4, adapters, boot, success criteria

Plan: [RB-4](./plan)

## Goal

RB-4 is closed: tests and fix phases merged, no unexplained ignored test, every no-op adapter names a phase not done, staff sign-in works end to end on the booted Rust app, success criteria ticked.

## Spec

ENG-441, ENG-570; plan *Success criteria*.

## Files owned

- Modify: test files only; plan *Success criteria* checkboxes

## Steps

1. `grep -rn 'test ticket:' apps/rust-api/crates/modules/{admin,appconfig}*`: each left has a reason or becomes a fix phase.
2. `grep -rn 'TODO(RB-' apps/rust-api/crates/app/src/adapters`: a TODO naming a done phase becomes a fix phase (including `TODO(RB-4.*)` left by RB-5 modules).
3. Boot `rb_bin_api`, sign in as staff with curl (password + TOTP), call `adminMetrics` and `adminUsers`.
4. Tick the success criteria that hold; list the others with the reason.

Always: Docker only where it works (RB-1 notes: 01 mini-m4 or 04 lap-m2; a local Postgres on a 557xx port is fine); containers `rb-4-8-*`, removed after. Postgres is migrated with `pnpm --filter api db:migrate` (goose owns the schema, ENG-593), tests read `TEST_DATABASE_URL`. Fill the `#[ignore = "test ticket: …"]` stubs the implementation phases left (`grep -rn 'test ticket:' apps/rust-api/crates/modules`) and the *Tests needed* lines of their Notes before writing new files. A bug in implementation code becomes `pnpm task fix RB-4.8 "<wrong behaviour>" --area rust --test "<file::name>" --expected "…" --actual "…"`; never fix implementation code here; a wrong test is fixed here. Commit `test: <what>`, last line `RB-4.8`; merge `plan/rb-4` (never rebase) before the final gate.

## Acceptance

- [ ] Every success criterion is ticked or listed in Notes as open with the reason.

## Gates

- [ ] `pnpm --filter rust-api test` (DB suites on, `TEST_DATABASE_URL` set) passes; every remaining ignored test of this scope has a reason or a fix phase.
- [ ] `pnpm check:rust-contract`, `pnpm gates:rust`, `pnpm format:check`.
- [ ] `pnpm typecheck:all`, `pnpm gen:check`, `pnpm task check`.
- [ ] Before done: merge `plan/rb-4` and run them again. Bugs open: `pnpm task status <id> blocked` (the fix phases are its blockers), never done.

## Notes


## Log

- 2026-11-08 waiting for RB-4.15 too
