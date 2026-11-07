---
title: "RB-1.17 Checks: contract, enums and shared constants"
id: RB-1.17
kind: phase
plan: RB-1
status: todo
area: rust
model: sonnet
brainstorm: no
priority: P0
owner:
branch:
blocked_by: [RB-1.16, RB-1.21]
specs: []
created: 2026-11-07
updated: "2026-11-07"
order: 17
---

# RB-1.17 Checks: contract, enums and shared constants

Plan: [RB-1](./plan)

## Goal

Checks beside the structure check of RB-1.21: `pnpm check:rust-contract` (every Rust operation matches the Go one: method, path, operationId, tag, parameters, request and 2xx/problem schemas), `pnpm --filter rust-api check:enums` (`ErrorCode`, mirrored enums and the shared constants and limits the API copies from `packages/core` equal their source; prefer generating the Rust constants from `packages/core` when a generator is simpler than a check), and an OpenAPI schema-name collision report; all in `typecheck:all`.

## Spec

Go `tools/{checkstructure,checkopenapi,checkenums}`; ENG-480, ENG-574; RB-1.2 rules.

## Files owned

- Create: the checks beside RB-1.21's tool (same form).
- Modify: `apps/rust-api/package.json`, root `package.json` (`check:rust-contract`, add the three to `typecheck:all` after `pnpm generate`).

## Steps

1. Contract check reads both generated YAML files (both are produced by `pnpm generate`; add `pnpm --filter rust-api openapi` to `generate`).
2. Each check prints a clear diff and exits 1; try one deliberate break per check and revert.

Always: read the plan's *Design* and *Decisions* first, and cite the RB-1.2 rule IDs once merged (before that, cite `RB-1 Design`). Commit on `task/rb-1-17` as you go (`<area>: <what>`, last line the phase id), merge `origin/plan/rb-1` (never rebase) before the final gate. No database, no Docker, no dev server in this phase. No real tests (owner rule): each test you would write is a named skipped stub where the real test will live (Rust `#[test] #[ignore = "test ticket: <scenario>"] fn <name>() {}` in the crate's `#[cfg(test)] mod tests` or `tests/<file>.rs`; JS `test.todo`) and a line under *Tests needed* in Notes (unit / integration / http, file, scenario). A library you add must be widely used in production, never a pre-release; pin it exact in `apps/rust-api/Cargo.toml` `[workspace.dependencies]` and say why in Notes. Small additive edits outside *Files owned* that the change needs are allowed; list them in Notes. `Cargo.lock` conflicts: the coordinator takes one side and runs `cargo check`.

## Acceptance

- [ ] The checks pass on the tree and fail on a deliberate break.

## Gates

- [ ] `pnpm gates:rust`, `pnpm typecheck:all`. Before done: merge `origin/plan/rb-1` and run them again. Work left: `pnpm task status RB-1.17 blocked`, never done.

## Notes

## Log
