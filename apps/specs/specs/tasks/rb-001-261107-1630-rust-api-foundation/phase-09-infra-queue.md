---
title: "RB-1.9 infra queue: apalis wrapper, jobs, schedules, drivers"
id: RB-1.9
kind: phase
plan: RB-1
status: todo
area: rust
model: opus
brainstorm: no
priority: P0
owner:
branch:
blocked_by: [RB-1.6]
specs: []
created: 2026-11-07
updated: 2026-11-07
order: 9
---

# RB-1.9 infra queue: apalis wrapper, jobs, schedules, drivers

Plan: [RB-1](./plan)

## Goal

`rb_infra_queue` wraps apalis 0.7 behind our `Queue` trait and `JobRegistry`: jobs named `<module>.<job-kebab>` with JSON payloads, enqueue with options (delay, dedupe id, max attempts), handlers that return ok / retry / `Permanent` (no retry), cron schedules in UTC that fire once per tick across processes, worker concurrency and graceful shutdown from config; drivers postgres (apalis-sql), redis (apalis-redis) and memory (tests), chosen by `QUEUE_DRIVER`.

## Spec

Go `component/queue` (+ `memory`, `redis`), *Jobs and events* and *Redis drivers and deploy modes* of `docs/api-architecture.md`; ENG-102, ENG-103, ENG-483..486, ENG-488; RB-1.2 rules.

## Files owned

- Create/modify: `apps/rust-api/crates/infra/queue/**`.

## Steps

1. Read the apalis 0.7 docs for: storage per backend, job ids / idempotency, retries and backoff, cron (`apalis-cron`), shutdown. Where apalis lacks a Go semantic (dedupe id, once-per-tick across processes), implement it in the wrapper (e.g. a unique key in Postgres / `SET NX` in Redis) and say how in Notes.
2. Modules see only our types: no apalis type in the public API.
3. The apalis Postgres tables: note how they are created (apalis migrations at boot vs our schema) and pick the one that keeps goose as schema owner during the port; write it in Notes for the spec.

Always: read the plan's *Design* and *Decisions* first, and cite the RB-1.2 rule IDs once merged (before that, cite `RB-1 Design`). Commit on `task/rb-1-9` as you go (`<area>: <what>`, last line the phase id), merge `origin/plan/rb-1` (never rebase) before the final gate. No database, no Docker, no dev server in this phase. No real tests (owner rule): each test you would write is a named skipped stub where the real test will live (Rust `#[test] #[ignore = "test ticket: <scenario>"] fn <name>() {}` in the crate's `#[cfg(test)] mod tests` or `tests/<file>.rs`; JS `test.todo`) and a line under *Tests needed* in Notes (unit / integration / http, file, scenario). A library you add must be widely used in production, never a pre-release; pin it exact in `apps/rust-api/Cargo.toml` `[workspace.dependencies]` and say why in Notes. Small additive edits outside *Files owned* that the change needs are allowed; list them in Notes. `Cargo.lock` conflicts: the coordinator takes one side and runs `cargo check`.

## Acceptance

- [ ] A rustdoc example registers a job and a schedule and enqueues with a dedupe id.

## Gates

- [ ] `pnpm gates:rust`. Before done: merge `origin/plan/rb-1` and run them again. Work left: `pnpm task status RB-1.9 blocked`, never done.

## Notes

## Log
