---
title: "RB-1.10 infra events: outbox publish, relay, listeners"
id: RB-1.10
kind: phase
plan: RB-1
status: todo
area: rust
model: opus
brainstorm: no
priority: P0
owner:
branch:
blocked_by: [RB-1.6, RB-1.9, RB-1.24]
specs: []
created: 2026-11-07
updated: "2026-11-07"
order: 10
---

# RB-1.10 infra events: outbox publish, relay, listeners

Plan: [RB-1](./plan)

## Goal

`rb_infra_events`: domain events on a Postgres outbox: `publish(&mut Tx, topic, payload)` inserts into `outbox_events` in the caller's transaction; a relay (worker role) claims batches with `FOR UPDATE SKIP LOCKED`, enqueues one job per registered listener with id `<lane>:on:<eventId>`, marks rows relayed, records attempts/errors; `listen::<T>(registry, lane, topic, handler)`; the retention sweep schedule; a memory driver for tests.

## Spec

Go `component/events` (+ `postgres`, `memory`, `relay.go`), `internal/app/events.go`, *Domain events*; ENG-91, ENG-474, ENG-485; RB-1.2 rules.

## Files owned

- Create/modify: `apps/rust-api/crates/infra/events/**`.

## Steps

1. Same table and columns as the goose migration that creates `outbox_events` in `apps/api/migrations` (read it); no schema change.
2. Wake the relay after a publishing commit (`Tx::after_commit` notify) plus a 1 s poll, like Go.

Always: read the plan's *Design* and *Decisions* first, and cite the RB-1.2 rule IDs once merged (before that, cite `RB-1 Design`). Commit on `task/rb-1-10` as you go (`<area>: <what>`, last line the phase id), merge `origin/plan/rb-1` (never rebase) before the final gate. No database, no Docker, no dev server in this phase. No real tests (owner rule): each test you would write is a named skipped stub where the real test will live (Rust `#[test] #[ignore = "test ticket: <scenario>"] fn <name>() {}` in the crate's `#[cfg(test)] mod tests` or `tests/<file>.rs`; JS `test.todo`) and a line under *Tests needed* in Notes (unit / integration / http, file, scenario). A library you add must be widely used in production, never a pre-release; pin it exact in `apps/rust-api/Cargo.toml` `[workspace.dependencies]` and say why in Notes. Small additive edits outside *Files owned* that the change needs are allowed; list them in Notes. `Cargo.lock` conflicts: the coordinator takes one side and runs `cargo check`.

## Acceptance

- [ ] Publish, relay and listen compile against `rb_infra_queue` and `rb_kernel_db` with a rustdoc example.

## Gates

- [ ] `pnpm gates:rust`. Before done: merge `origin/plan/rb-1` and run them again. Work left: `pnpm task status RB-1.10 blocked`, never done.

## Notes

## Log
