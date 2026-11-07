---
title: "RB-1.20 Tests: kernel, infra drivers, wiring, appconfig, checks"
id: RB-1.20
kind: phase
plan: RB-1
status: todo
area: test
model: sonnet
brainstorm: no
priority: P0
owner:
branch:
blocked_by: [RB-1.1, RB-1.2, RB-1.3, RB-1.4, RB-1.5, RB-1.6, RB-1.7, RB-1.8, RB-1.9, RB-1.10, RB-1.11, RB-1.12, RB-1.13, RB-1.14, RB-1.15, RB-1.16, RB-1.17, RB-1.18, RB-1.19, RB-1.21, RB-1.22, RB-1.23, RB-1.24, RB-1.25, RB-1.26, RB-1.27, RB-1.28]
specs: []
created: 2026-11-07
updated: "2026-11-07"
order: 20
---

# RB-1.20 Tests: kernel, infra drivers, wiring, appconfig, checks

Plan: [RB-1](./plan)

## Goal

Every placeholder of RB-1.3..1.19 is a real test and passes: kernel unit tests; driver suites for cache, pubsub, queue, events on memory and on Postgres / Redis (testcontainers or the Go test stack); transaction and after-commit behaviour on Postgres; realtime hub (axum test WebSocket); wiring boot in single and cluster; `appconfig` HTTP tests with `oneshot` against a migrated database, compared with the Go responses; checks fail on fixtures; generators in `gen:check`; Go/Rust compatibility of tokens, hashes and ciphertexts.

## Spec

RB-1.2 rules; ENG-441, ENG-442, ENG-565.

## Files owned

- Modify: the `#[ignore]` stubs and `tests/` files of every crate, `apps/rust-api/package.json` `test`, root `test:rust` if useful.

## Steps

1. Docker only on 01 mini-m4 or 04 lap-m2, on its own container names and ports; stop it after. Schema from the goose migrations (`pnpm --filter api db:migrate`).
2. A bug in implementation code becomes `pnpm task fix RB-1.20 "<wrong behaviour>" --area rust`; the phase then ends `blocked`.

Always: read the plan's *Design* and *Decisions* first, and cite the RB-1.2 rule IDs once merged (before that, cite `RB-1 Design`). Commit on `task/rb-1-20` as you go (`<area>: <what>`, last line the phase id), merge `origin/plan/rb-1` (never rebase) before the final gate. No database, no Docker, no dev server in this phase. No real tests (owner rule): each test you would write is a named skipped stub where the real test will live (Rust `#[test] #[ignore = "test ticket: <scenario>"] fn <name>() {}` in the crate's `#[cfg(test)] mod tests` or `tests/<file>.rs`; JS `test.todo`) and a line under *Tests needed* in Notes (unit / integration / http, file, scenario). A library you add must be widely used in production, never a pre-release; pin it exact in `apps/rust-api/Cargo.toml` `[workspace.dependencies]` and say why in Notes. Small additive edits outside *Files owned* that the change needs are allowed; list them in Notes. `Cargo.lock` conflicts: the coordinator takes one side and runs `cargo check`.

## Acceptance

- [ ] All tests pass or each skipped one has a reason; fix phases listed in Notes.

## Gates

- [ ] `pnpm --filter rust-api test`, `pnpm typecheck:all`, `pnpm gen:check`, `pnpm format:check`. Before done: merge `origin/plan/rb-1` and run them again. Work left: `pnpm task status RB-1.20 blocked`, never done.

## Notes

- From RB-1.8: the cache/pubsub contract stubs need driver factories (memory, redis when REDIS_URL is set) supplied by the test phase. (from RB-1.8)
- From RB-1.25: run pnpm --filter api db:migrate on an empty database (the apalis migration 20261107102247_queue_apalis_tables.sql was never executed) and a postgres enqueue/dequeue through rb_infra_queue on the app pool. (from RB-1.25)
- From RB-1.18: run the full pnpm gen:check once (the worker did not, it is slow); it samples every rust target. (from RB-1.18)

## Log

- 2026-11-07 waiting for RB-1.22 too
- 2026-11-07 waiting for RB-1.23 too
- 2026-11-07 waiting for RB-1.24 too
- 2026-11-07 waiting for RB-1.25 too
- 2026-11-07 waiting for RB-1.26 too
- 2026-11-07 waiting for RB-1.27 too
- 2026-11-07 waiting for RB-1.28 too
