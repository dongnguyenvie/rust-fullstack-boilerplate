---
title: "RB-1.18 Generators: rust module, operation, job, event"
id: RB-1.18
kind: phase
plan: RB-1
status: todo
area: rust
model: sonnet
brainstorm: no
priority: P0
owner:
branch:
blocked_by: [RB-1.16]
specs: []
created: 2026-11-07
updated: 2026-11-07
order: 18
---

# RB-1.18 Generators: rust module, operation, job, event

Plan: [RB-1](./plan)

## Goal

`pnpm gen` writes Rust code from the reference module: `rust:module <name>`, `rust:operation <module> <operationId> <method> <path>`, `rust:job <module> <job>`, `rust:event <module> <eventPastTense>`, `rust:component <name> <driver>`, each with `--dry`, and `pnpm gen:check` covers them.

## Spec

Go generators in `scripts/gen` (`api:*`), ENG-510, ENG-512; RB-1.2 rules.

## Files owned

- Create: `scripts/gen/rust/**` templates and targets.
- Modify: `scripts/gen/index.mjs` (register targets), `scripts/gen/check.mjs` (sample run of each into a temp copy, then `cargo check`).

## Steps

1. Follow the existing generator style; templates from `rb_mod_appconfig` (RB-1.16).
2. A generated module compiles, is registered with one line in `rb_app`, and passes `check:structure`.

Always: read the plan's *Design* and *Decisions* first, and cite the RB-1.2 rule IDs once merged (before that, cite `RB-1 Design`). Commit on `task/rb-1-18` as you go (`<area>: <what>`, last line the phase id), merge `origin/plan/rb-1` (never rebase) before the final gate. No database, no Docker, no dev server in this phase. No real tests (owner rule): each test you would write is a named skipped stub where the real test will live (Rust `#[test] #[ignore = "test ticket: <scenario>"] fn <name>() {}` in the crate's `#[cfg(test)] mod tests` or `tests/<file>.rs`; JS `test.todo`) and a line under *Tests needed* in Notes (unit / integration / http, file, scenario). A library you add must be widely used in production, never a pre-release; pin it exact in `apps/rust-api/Cargo.toml` `[workspace.dependencies]` and say why in Notes. Small additive edits outside *Files owned* that the change needs are allowed; list them in Notes. `Cargo.lock` conflicts: the coordinator takes one side and runs `cargo check`.

## Acceptance

- [ ] Each target works with `--dry` and for real in `gen:check`.

## Gates

- [ ] `pnpm gates:infra`, `pnpm gates:rust`. Before done: merge `origin/plan/rb-1` and run them again. Work left: `pnpm task status RB-1.18 blocked`, never done.

## Notes

## Log
