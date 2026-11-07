---
title: "RB-1.6 kernel/db: pool, Tx carrier, savepoints, after_commit"
id: RB-1.6
kind: phase
plan: RB-1
status: todo
area: rust
model: opus
brainstorm: no
priority: P0
owner:
branch:
blocked_by: [RB-1.3]
specs: []
created: 2026-11-07
updated: 2026-11-07
order: 6
---

# RB-1.6 kernel/db: pool, Tx carrier, savepoints, after_commit

Plan: [RB-1](./plan)

## Goal

`rb_kernel_db` wraps sqlx: pool from config (lazy connect so `/healthz` and `cli openapi` need no DB), a `Tx` type that is the only transaction carrier (begin, savepoint when nested, commit, rollback on drop), `after_commit` callbacks run once after commit on a detached task, helpers for one optional row and for constraint-name to `AppError` mapping (unique, foreign key, check).

## Spec

Go `common/dbtx` and *Transactions* in `docs/api-architecture.md`; ENG-489; RB-1.2 transaction rule.

## Files owned

- Create/modify: `apps/rust-api/crates/kernel/db/**`.

## Steps

1. Design the API so a repository takes `&mut Tx` or the pool through one trait (`Executor`-like) and cannot open a second connection while a transaction is open (the Go pool-freeze lesson).
2. `in_tx(|tx| async move { ... })` helper with the borrow shape that compiles cleanly (boxed future or the `async closure` form of the current stable Rust); document it in rustdoc with an example.
3. Runtime queries only.

Always: read the plan's *Design* and *Decisions* first, and cite the RB-1.2 rule IDs once merged (before that, cite `RB-1 Design`). Commit on `task/rb-1-6` as you go (`<area>: <what>`, last line the phase id), merge `origin/plan/rb-1` (never rebase) before the final gate. No database, no Docker, no dev server in this phase. No real tests (owner rule): each test you would write is a named skipped stub where the real test will live (Rust `#[test] #[ignore = "test ticket: <scenario>"] fn <name>() {}` in the crate's `#[cfg(test)] mod tests` or `tests/<file>.rs`; JS `test.todo`) and a line under *Tests needed* in Notes (unit / integration / http, file, scenario). A library you add must be widely used in production, never a pre-release; pin it exact in `apps/rust-api/Cargo.toml` `[workspace.dependencies]` and say why in Notes. Small additive edits outside *Files owned* that the change needs are allowed; list them in Notes. `Cargo.lock` conflicts: the coordinator takes one side and runs `cargo check`.

## Acceptance

- [ ] rustdoc example of a use case doing two writes and an after-commit action in one transaction.

## Gates

- [ ] `pnpm gates:rust`. Before done: merge `origin/plan/rb-1` and run them again. Work left: `pnpm task status RB-1.6 blocked`, never done.

## Notes

## Log
