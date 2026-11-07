---
title: "RB-1.15 app wiring: Deps, drivers, Module trait, deploy modes, bins/worker, cli"
id: RB-1.15
kind: phase
plan: RB-1
status: todo
area: rust
model: opus
brainstorm: no
priority: P0
owner:
branch:
blocked_by: [RB-1.7, RB-1.8, RB-1.9, RB-1.10, RB-1.11, RB-1.12, RB-1.13, RB-1.14]
specs: []
created: 2026-11-07
updated: "2026-11-07"
order: 15
---

# RB-1.15 app wiring: Deps, drivers, Module trait, deploy modes, bins/worker, cli

Plan: [RB-1](./plan)

## Goal

`rb_app` wires everything: `Deps` (`rb_kernel_platform`) built from config with the driver of each component, the `Module` trait (`router()`, `jobs(&mut JobRegistry)`, `openapi()`), the module list in dependency order with one registration file per module (`app/src/modules/<m>.rs`: build, providers, adapters) and one line per module in the ordered list, so parallel module phases never edit the same file, adapters between ports, `DEPLOY_MODE` single / cluster with `--worker` flag and refusals, `bins/api` and `bins/worker` running HTTP / workers / relay / schedules under one shutdown, `bins/cli seed` stub that calls module seeders later; `cli openapi` builds the app on memory drivers (offline).

## Spec

Go `internal/app/*`, `internal/platform/deps.go`, `cmd/*`; ENG-488, ENG-569, ENG-571, ENG-575; RB-1.2 rules.

## Files owned

- Create/modify: `apps/rust-api/crates/app/**`, `apps/rust-api/crates/kernel/platform/**`, `apps/rust-api/crates/bins/api/**`, `apps/rust-api/crates/bins/worker/**`, `apps/rust-api/crates/bins/cli/**`.

## Steps

1. `Providers` per module are plain structs of `Arc<dyn Trait>`; the compiler checks completeness.
2. Offline mode (openapi) must not dial anything: memory drivers, lazy pool.
3. Register `close()` of every driver with the shutdown sequence.

Always: read the plan's *Design* and *Decisions* first, and cite the RB-1.2 rule IDs once merged (before that, cite `RB-1 Design`). Commit on `task/rb-1-15` as you go (`<area>: <what>`, last line the phase id), merge `origin/plan/rb-1` (never rebase) before the final gate. No database, no Docker, no dev server in this phase. No real tests (owner rule): each test you would write is a named skipped stub where the real test will live (Rust `#[test] #[ignore = "test ticket: <scenario>"] fn <name>() {}` in the crate's `#[cfg(test)] mod tests` or `tests/<file>.rs`; JS `test.todo`) and a line under *Tests needed* in Notes (unit / integration / http, file, scenario). A library you add must be widely used in production, never a pre-release; pin it exact in `apps/rust-api/Cargo.toml` `[workspace.dependencies]` and say why in Notes. Small additive edits outside *Files owned* that the change needs are allowed; list them in Notes. `Cargo.lock` conflicts: the coordinator takes one side and runs `cargo check`.

## Acceptance

- [ ] `cargo run -p rb_bin_api` boots on memory drivers without a DB (readyz 503, healthz 200); `rb_bin_worker` boots and idles.

## Gates

- [ ] `pnpm gates:rust`. Before done: merge `origin/plan/rb-1` and run them again. Work left: `pnpm task status RB-1.15 blocked`, never done.

## Notes

- From RB-1.6: impl From<rb_kernel_db::DbError> for rb_kernel_core::AppError is missing; add it in rb_kernel_db (it owns DbError and depends on core), mapping constraint errors through map_constraint. (from RB-1.6)
- From RB-1.7: left for rb_app: hyper server timeouts (read header / idle like Go), /docs, the DB and cache ReadyChecks behind /readyz, and the later ENG-575 shutdown steps (workers, relay, hub, drivers close) after the HTTP drain. Details in RB-1.7 Notes. (from RB-1.7)
- From RB-1.14: build the realtime Hub in Deps from config (socket cap, ping, budget) and register its close(budget) in the shutdown. The /v1/realtime route and the auth SessionCheck belong to the realtime and auth module plans, not RB-1. (from RB-1.14)
- From RB-1.10: events::listen takes the outbox router explicitly (JobRegistry is not a router): pass &*outbox into each module's jobs() alongside the registry; build the relay and the retention sweep schedule in the worker role. (from RB-1.10)

## Log
