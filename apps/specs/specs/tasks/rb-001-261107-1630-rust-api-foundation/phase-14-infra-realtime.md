---
title: "RB-1.14 infra realtime: WebSocket hub over pubsub"
id: RB-1.14
kind: phase
plan: RB-1
status: todo
area: rust
model: opus
brainstorm: no
priority: P0
owner:
branch:
blocked_by: [RB-1.7, RB-1.8]
specs: []
created: 2026-11-07
updated: 2026-11-07
order: 14
---

# RB-1.14 infra realtime: WebSocket hub over pubsub

Plan: [RB-1](./plan)

## Goal

`rb_infra_realtime`: the WebSocket hub: per-member socket sets with the per-member cap, envelopes `{ type, data }`, `send_to_user` / `send_to_room`, fan-out and close requests across instances through `rb_infra_pubsub`, server ping every 30 s with a re-check hook (auth plugs in later), the close codes 1001 / 4001 / 4008 / 4029, slow-reader drop, shutdown that waits for sockets within the budget; the axum upgrade handler helper with subprotocol auth.

## Spec

Go `component/realtime` and *Realtime* in `docs/api-architecture.md`; ENG-36..38; RB-1.2 rules.

## Files owned

- Create/modify: `apps/rust-api/crates/infra/realtime/**`.

## Steps

1. The subprotocol name and message shapes stay identical so `core/api/realtime.ts` (web, mobile) works unchanged.
2. Auth check is a trait the hub calls (`SessionCheck`); the auth module answers it later.

Always: read the plan's *Design* and *Decisions* first, and cite the RB-1.2 rule IDs once merged (before that, cite `RB-1 Design`). Commit on `task/rb-1-14` as you go (`<area>: <what>`, last line the phase id), merge `origin/plan/rb-1` (never rebase) before the final gate. No database, no Docker, no dev server in this phase. No real tests (owner rule): each test you would write is a named skipped stub where the real test will live (Rust `#[test] #[ignore = "test ticket: <scenario>"] fn <name>() {}` in the crate's `#[cfg(test)] mod tests` or `tests/<file>.rs`; JS `test.todo`) and a line under *Tests needed* in Notes (unit / integration / http, file, scenario). A library you add must be widely used in production, never a pre-release; pin it exact in `apps/rust-api/Cargo.toml` `[workspace.dependencies]` and say why in Notes. Small additive edits outside *Files owned* that the change needs are allowed; list them in Notes. `Cargo.lock` conflicts: the coordinator takes one side and runs `cargo check`.

## Acceptance

- [ ] Hub API and close codes documented; compiles with the memory pubsub driver.

## Gates

- [ ] `pnpm gates:rust`. Before done: merge `origin/plan/rb-1` and run them again. Work left: `pnpm task status RB-1.14 blocked`, never done.

## Notes

## Log
