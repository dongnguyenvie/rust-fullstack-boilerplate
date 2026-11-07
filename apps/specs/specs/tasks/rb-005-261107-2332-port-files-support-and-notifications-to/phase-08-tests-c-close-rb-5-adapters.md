---
title: "RB-5.8 Tests C: close RB-5, adapters, boot, success criteria"
id: RB-5.8
kind: phase
plan: RB-5
status: todo
area: test
model: haiku
brainstorm: no
priority: P1
owner:
branch:
blocked_by: [RB-5.6, RB-5.7]
specs: [ENG-441, ENG-570]
created: 2026-11-07
updated: "2026-11-07"
order: 8
---

# RB-5.8 Tests C: close RB-5, adapters, boot, success criteria

Plan: [RB-5](./plan)

## Goal

RB-5 is closed: tests and fix phases merged, no unexplained ignored test, every no-op adapter names a phase not done (files and notifications slots left by RB-3 / RB-4 replaced), the Rust app boots single and cluster with these modules, success criteria ticked.

## Spec

ENG-441, ENG-570; plan *Success criteria*.

## Files owned

- Modify: test files only; plan *Success criteria* checkboxes

## Steps

1. `grep -rn 'test ticket:' apps/rust-api/crates/modules/{files,support,notifications}*`: each left has a reason or becomes a fix phase.
2. `grep -rn 'TODO(RB-' apps/rust-api/crates/app/src/adapters`: every `TODO(RB-5.*)` is gone; any naming a done phase becomes a fix phase.
3. Boot single (memory drivers) and cluster (`rb_bin_api --worker=false` + `rb_bin_worker`, Redis): upload a file end to end and run `notifications.purge-stale-tokens` once.
4. Tick the success criteria that hold; list the others with the reason.

Always: Docker only where it works (RB-1 notes: 01 mini-m4 or 04 lap-m2; a local Postgres on a 557xx port is fine); containers `rb-5-8-*`, removed after. Postgres is migrated with `pnpm --filter api db:migrate` (goose owns the schema, ENG-593), tests read `TEST_DATABASE_URL`. Fill the `#[ignore = "test ticket: …"]` stubs the implementation phases left (`grep -rn 'test ticket:' apps/rust-api/crates/modules`) and the *Tests needed* lines of their Notes before writing new files. A bug in implementation code becomes `pnpm task fix RB-5.8 "<wrong behaviour>" --area rust --test "<file::name>" --expected "…" --actual "…"`; never fix implementation code here; a wrong test is fixed here. Commit `test: <what>`, last line `RB-5.8`; merge `plan/rb-5` (never rebase) before the final gate.

## Acceptance

- [ ] Every success criterion is ticked or listed in Notes as open with the reason.

## Gates

- [ ] `pnpm --filter rust-api test` (DB suites on, `TEST_DATABASE_URL` set) passes; every remaining ignored test of this scope has a reason or a fix phase.
- [ ] `pnpm check:rust-contract`, `pnpm gates:rust`, `pnpm format:check`.
- [ ] `pnpm typecheck:all`, `pnpm gen:check`, `pnpm task check`.
- [ ] Before done: merge `plan/rb-5` and run them again. Bugs open: `pnpm task status <id> blocked` (the fix phases are its blockers), never done.

## Notes


## Log
