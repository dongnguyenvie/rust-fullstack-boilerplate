---
title: "RB-1.2 Spec: Rust API engineering rules"
id: RB-1.2
kind: phase
plan: RB-1
status: todo
area: spec
model: opus
brainstorm: no
priority: P0
owner:
branch:
blocked_by: [RB-1.1]
specs: []
created: 2026-11-07
updated: 2026-11-07
order: 2
---

# RB-1.2 Spec: Rust API engineering rules

Plan: [RB-1](./plan)

## Goal

`engineering.md` holds the rules of the Rust API so every later phase cites IDs: layout and crates, dependency rules, layers inside a module, ports and wiring, errors and codes, transactions, components and drivers with the chosen libraries, jobs/events on apalis and the outbox, realtime, config, contract conformance, schema ownership during the port, gates and naming (crates `rb_<group>_<name>`; OpenAPI schema names unique across modules, prefixed by module when generic), the sync of shared constants and limits from `packages/core`, library policy (adopted, stable, wrapped, exact pins).

## Spec

New `ENG-<n>` rules (next free numbers, check the end of each table); cross-reference the Go rules they mirror (ENG-350.., ENG-470.., ENG-483.., ENG-488, ENG-569, ENG-575).

## Files owned

- Modify: `apps/specs/specs/boilerplate/engineering.md`; `apps/specs/specs/boilerplate/_index.md` only for a map row.
- Do not touch code or docs.

## Steps

1. One rule per concern listed in *Goal*, content from the plan *Design* and *Decisions*; the Go rules stay (they describe `apps/api` until it is removed).
2. Decide and write the open picks of *Design*: `time` vs `chrono` (pick the one sqlx, utoipa and validator integrate with best), `figment` env layout, problem+json body shape identical to Go (`{ status, code, title, ...extra, details }`).
3. Transactions: Rust has no ctx carrier; the rule is an explicit `&mut Tx` passed to repositories and to port methods that must join the transaction, `Tx::after_commit`, savepoints on nesting.
4. List the new IDs in Notes as a table (rule → topic).
5. `pnpm lint:spec` (0 duplicates).

Always: read the plan's *Design* and *Decisions* first, and cite the RB-1.2 rule IDs once merged (before that, cite `RB-1 Design`). Commit on `task/rb-1-2` as you go (`<area>: <what>`, last line the phase id), merge `origin/plan/rb-1` (never rebase) before the final gate. No database, no Docker, no dev server in this phase. No real tests (owner rule): each test you would write is a named skipped stub where the real test will live (Rust `#[test] #[ignore = "test ticket: <scenario>"] fn <name>() {}` in the crate's `#[cfg(test)] mod tests` or `tests/<file>.rs`; JS `test.todo`) and a line under *Tests needed* in Notes (unit / integration / http, file, scenario). A library you add must be widely used in production, never a pre-release; pin it exact in `apps/rust-api/Cargo.toml` `[workspace.dependencies]` and say why in Notes. Small additive edits outside *Files owned* that the change needs are allowed; list them in Notes. `Cargo.lock` conflicts: the coordinator takes one side and runs `cargo check`.

## Acceptance

- [ ] Every concern of *Goal* has a rule; IDs listed in Notes.

## Gates

- [ ] `pnpm gates:spec`, `pnpm format:check`. Before done: merge `origin/plan/rb-1` and run them again. Work left: `pnpm task status RB-1.2 blocked`, never done.

## Notes

## Log
