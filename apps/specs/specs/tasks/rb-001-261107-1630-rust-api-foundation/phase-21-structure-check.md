---
title: "RB-1.21 Structure check: crate dependency and layout rules"
id: RB-1.21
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
order: 21
---

# RB-1.21 Structure check: crate dependency and layout rules

Plan: [RB-1](./plan)

## Goal

`pnpm --filter rust-api check:structure` guards the layout from the first module and component on (guard rails first): from `cargo metadata`, module crates depend only on `kernel/*`, `infra/*` and other modules' `*_port`; `kernel/*` and `infra/*` never on `modules/*` or `app`; `*_port` crates depend on no module; only `bins/*` and `app` depend on `app`-level crates; and the folder layout of a module (`domain`, `app`, `infra`, `http`, one operation per file) and crate naming hold. Part of `check:rust` and `typecheck:all`.

## Spec

Plan *Design* (dependency rules); Go `tools/checkstructure` (read for the kinds of rule); ENG-480; RB-1.2 rules once merged.

## Files owned

- Create: `apps/rust-api/tools/check_structure/` (a small bin crate in the workspace, or a Node script under `scripts/`; pick one and say why; RB-1.17 puts its checks beside it).
- Modify: `apps/rust-api/package.json` (`check:structure`), root `package.json` (`check:rust` runs it).

## Steps

1. Rules as data (one table in the tool) so later plans add a rule in one line.
2. Clear output: crate, offending dependency or path, the rule.
3. Try one deliberate break per rule on a stub crate and revert.

Always: read the plan's *Design* and *Decisions* first, and cite the RB-1.2 rule IDs once merged (before that, cite `RB-1 Design`). Commit on `task/rb-1-21` as you go (`<area>: <what>`, last line the phase id), merge `origin/plan/rb-1` (never rebase) before the final gate. No database, no Docker, no dev server in this phase. No real tests (owner rule): each test you would write is a named skipped stub where the real test will live (Rust `#[test] #[ignore = "test ticket: <scenario>"] fn <name>() {}` in the crate's `#[cfg(test)] mod tests` or `tests/<file>.rs`; JS `test.todo`) and a line under *Tests needed* in Notes (unit / integration / http, file, scenario). A library you add must be widely used in production, never a pre-release; pin it exact in `apps/rust-api/Cargo.toml` `[workspace.dependencies]` and say why in Notes. Small additive edits outside *Files owned* that the change needs are allowed; list them in Notes. `Cargo.lock` conflicts: the coordinator takes one side and runs `cargo check`.

## Acceptance

- [ ] Passes on the stub workspace, fails on each deliberate break.

## Gates

- [ ] `pnpm gates:rust`, `pnpm format:check`. Before done: merge `origin/plan/rb-1` and run them again. Work left: `pnpm task status RB-1.21 blocked`, never done.

## Notes

## Log
