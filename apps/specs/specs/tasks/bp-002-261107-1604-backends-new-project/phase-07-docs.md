---
title: "BP-2.7 Docs: rust-api guides, new-project and agent docs"
id: BP-2.7
kind: phase
plan: BP-2
status: todo
area: docs
model: sonnet
brainstorm: no
priority: P1
owner:
branch:
blocked_by: [BP-2.2, BP-2.5, BP-2.6]
specs: []
created: 2026-11-07
updated: 2026-11-07
order: 7
---

# BP-2.7 Docs: rust-api guides, new-project and agent docs

Plan: [BP-2](./plan)

## Goal

Every agent and human doc describes the two backends and the new-project path: root `CLAUDE.md` apps table, `AGENTS.md`, `apps/go-api/{CLAUDE.md,README.md}`, new `apps/rust-api/CLAUDE.md` and `docs/rust-api-architecture.md`, `docs/new-project.md` (apps list with go-api / rust-api, §3.1 via `pnpm new-project` and the skill), `docs/codebase-summary.md`, `docs/workflow.md`, `README.md`, `packages/repo-skills/README.md` — citing the BP-2.2 rule IDs.

## Spec

BP-2.2 rules; ENG-536 (`pnpm check:docs`).

## Files owned

- Create: `apps/rust-api/CLAUDE.md`, `docs/rust-api-architecture.md`.
- Modify: `CLAUDE.md`, `AGENTS.md`, `README.md`, `SUMMARY.md` (product line: Go and Rust backends), `docs/new-project.md`, `docs/codebase-summary.md`, `docs/workflow.md`, `docs/api-architecture.md` (title says go-api), `apps/go-api/CLAUDE.md`, `apps/go-api/README.md`, `apps/rust-api/README.md`, `packages/repo-skills/README.md`.

## Steps

1. Root `CLAUDE.md`: apps table rows `apps/go-api` and `apps/rust-api` (port 7002, partial, contract from go-api), rule 9 toolchain gains Rust, rule 11 gates gain `pnpm check:rust`; the new-project line names the `new-project` skill and `pnpm new-project`.
2. `docs/new-project.md`: §0 apps row lists `go-api`, `rust-api`, `web`, `mobile` and the refused combinations; §2 *Apps* adds `apps/rust-api`; §3.1 starts with the skill / `pnpm new-project`, keeps the manual commands as the fallback.
3. `docs/rust-api-architecture.md`: layout, how to add an operation that already exists in go-api (contract first, then Rust, then `check:rust-contract`), config, errors, readiness, what is not there yet.
4. Only commands that exist; `pnpm check:docs`.

Always: commit on `task/bp-2-7` as you go (`<area>: <what>`, last line the phase id), merge `origin/plan/bp-2` (never rebase) before the final gate. No real tests (owner rule): a test you would write becomes a named skipped stub next to the code (Rust `#[test] #[ignore = "test ticket: <scenario>"]`, JS `it.todo("<scenario>")` / `test.todo`) and a line under *Tests needed* in Notes. Small additive edits outside *Files owned* that the change needs (a doc line naming a path, an ls-lint entry) are allowed: do them and list them in Notes.

## Acceptance

- [ ] No doc names `apps/api` or a command that does not exist; the rust-api and new-project paths are documented end to end.

## Gates

- [ ] `pnpm gates:docs`, `pnpm format:check`. Before done: merge `origin/plan/bp-2` and run them again. Work left: `pnpm task status BP-2.7 blocked`, never done.

## Notes

## Log
