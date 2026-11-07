---
title: "RB-1.5 kernel/config: typed env config of every group"
id: RB-1.5
kind: phase
plan: RB-1
status: todo
area: rust
model: sonnet
brainstorm: no
priority: P0
owner:
branch:
blocked_by: [RB-1.3]
specs: []
created: 2026-11-07
updated: 2026-11-07
order: 5
---

# RB-1.5 kernel/config: typed env config of every group

Plan: [RB-1](./plan)

## Goal

`rb_kernel_config` reads the whole environment once into typed structs (one per group: app, http, db, redis, drivers and deploy mode, auth/tokens, mail, sms, push, storage, observability, realtime, limits), with the same variable names and defaults as `apps/api/.env.example` and `apps/api/internal/config`, and the same boot refusals (cluster needs redis drivers, worker off with memory queue, production checks).

## Spec

Go `internal/config` (all files), ENG-73..78, ENG-405, ENG-488, ENG-569, ENG-576; RB-1.2 rules.

## Files owned

- Create/modify: `apps/rust-api/crates/kernel/config/**`, `apps/rust-api/.env.example` (full list, same names).

## Steps

1. figment env provider + dotenvy for local `.env`; no global statics: `Config::load()` returns the struct, passed down explicitly.
2. Secrets wrapped (a `Secret<String>` newtype that redacts `Debug`).
3. Every refusal returns a typed error naming the variable.

Always: read the plan's *Design* and *Decisions* first, and cite the RB-1.2 rule IDs once merged (before that, cite `RB-1 Design`). Commit on `task/rb-1-5` as you go (`<area>: <what>`, last line the phase id), merge `origin/plan/rb-1` (never rebase) before the final gate. No database, no Docker, no dev server in this phase. No real tests (owner rule): each test you would write is a named skipped stub where the real test will live (Rust `#[test] #[ignore = "test ticket: <scenario>"] fn <name>() {}` in the crate's `#[cfg(test)] mod tests` or `tests/<file>.rs`; JS `test.todo`) and a line under *Tests needed* in Notes (unit / integration / http, file, scenario). A library you add must be widely used in production, never a pre-release; pin it exact in `apps/rust-api/Cargo.toml` `[workspace.dependencies]` and say why in Notes. Small additive edits outside *Files owned* that the change needs are allowed; list them in Notes. `Cargo.lock` conflicts: the coordinator takes one side and runs `cargo check`.

## Acceptance

- [ ] Every variable of `apps/api/.env.example` has a field or is listed in Notes as not needed by Rust (with why).

## Gates

- [ ] `pnpm gates:rust`. Before done: merge `origin/plan/rb-1` and run them again. Work left: `pnpm task status RB-1.5 blocked`, never done.

## Notes

## Log
