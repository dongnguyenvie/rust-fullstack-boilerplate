---
title: "RB-1.8 infra cache, pubsub, ratelimit: traits, memory and redis drivers"
id: RB-1.8
kind: phase
plan: RB-1
status: todo
area: rust
model: sonnet
brainstorm: no
priority: P0
owner:
branch:
blocked_by: [RB-1.4, RB-1.5]
specs: []
created: 2026-11-07
updated: 2026-11-07
order: 8
---

# RB-1.8 infra cache, pubsub, ratelimit: traits, memory and redis drivers

Plan: [RB-1](./plan)

## Goal

`rb_infra_cache`, `rb_infra_pubsub`, `rb_infra_ratelimit`: traits with the behaviour of the Go components, memory drivers (moka; tokio broadcast) and redis drivers (redis + deadpool-redis), key prefix from config, rate limiter as fixed window on the cache (and governor for memory if simpler), each driver behind a cargo feature.

## Spec

Go `component/{cache,pubsub,ratelimit}` and `internal/testutil/contract/{cache,pubsub}.go`; ENG-569; RB-1.2 rules.

## Files owned

- Create/modify: `apps/rust-api/crates/infra/cache/**`, `apps/rust-api/crates/infra/pubsub/**`, `apps/rust-api/crates/infra/ratelimit/**`.

## Steps

1. Match Go semantics: `Incr` keeps the expiry of an existing key; pubsub delivers to every subscriber, at most once, no persistence.
2. Shared driver suite as a test-helper module (skipped stubs now) that both drivers will run in RB-1.20, redis only when `REDIS_URL` is set.

Always: read the plan's *Design* and *Decisions* first, and cite the RB-1.2 rule IDs once merged (before that, cite `RB-1 Design`). Commit on `task/rb-1-8` as you go (`<area>: <what>`, last line the phase id), merge `origin/plan/rb-1` (never rebase) before the final gate. No database, no Docker, no dev server in this phase. No real tests (owner rule): each test you would write is a named skipped stub where the real test will live (Rust `#[test] #[ignore = "test ticket: <scenario>"] fn <name>() {}` in the crate's `#[cfg(test)] mod tests` or `tests/<file>.rs`; JS `test.todo`) and a line under *Tests needed* in Notes (unit / integration / http, file, scenario). A library you add must be widely used in production, never a pre-release; pin it exact in `apps/rust-api/Cargo.toml` `[workspace.dependencies]` and say why in Notes. Small additive edits outside *Files owned* that the change needs are allowed; list them in Notes. `Cargo.lock` conflicts: the coordinator takes one side and runs `cargo check`.

## Acceptance

- [ ] Both drivers compile behind their features; `close()` on each.

## Gates

- [ ] `pnpm gates:rust`. Before done: merge `origin/plan/rb-1` and run them again. Work left: `pnpm task status RB-1.8 blocked`, never done.

## Notes

## Log
