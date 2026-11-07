---
title: "BP-2.8 Tests: new-project script, rust-api, contract check"
id: BP-2.8
kind: phase
plan: BP-2
status: todo
area: test
model: sonnet
brainstorm: no
priority: P1
owner:
branch:
blocked_by: [BP-2.1, BP-2.2, BP-2.3, BP-2.4, BP-2.5, BP-2.6, BP-2.7]
specs: []
created: 2026-11-07
updated: 2026-11-07
order: 8
---

# BP-2.8 Tests: new-project script, rust-api, contract check

Plan: [BP-2](./plan)

## Goal

The placeholders of BP-2.1..2.7 are real tests and pass: `pnpm new-project` (arg validation, refused combos, dry run output, a real clone from `--source .` into a temp dir with each app subset: no reference to a removed app left), rust-api (`cargo test`: config parsing, problem+json shape, health/ready handlers with axum `oneshot`; the two read routes against a test Postgres if the go-api test stack is available, else marked ignored with the reason), `check:rust-contract` (passes on the tree, fails on a mutated contract fixture).

## Spec

BP-2.2 rules; ENG-441.

## Files owned

- Modify: `scripts/new-project.test.mjs`, the Rust `#[ignore]` stubs in `apps/rust-api`, a fixture under `scripts/__fixtures__/rust-contract/` if needed, `apps/rust-api/package.json` `test`, root `package.json` (`test:new-project` if useful).

## Steps

1. Fill every placeholder; `node --test scripts/new-project.test.mjs`; `pnpm --filter rust-api test`.
2. Route tests with a DB: use `apps/go-api/scripts/test-stack.sh` only on 04 lap-m2 or 01 mini-m4, run goose migrations from go-api, stop the stack after. If no Docker is allowed on the machine, keep them `#[ignore]` with the reason and say so.
3. A bug in implementation code becomes `pnpm task fix BP-2.8 "<wrong behaviour>" --area <area>`; the phase then ends `blocked`.

Always: commit on `task/bp-2-8` as you go (`<area>: <what>`, last line the phase id), merge `origin/plan/bp-2` (never rebase) before the final gate. No real tests (owner rule): a test you would write becomes a named skipped stub next to the code (Rust `#[test] #[ignore = "test ticket: <scenario>"]`, JS `it.todo("<scenario>")` / `test.todo`) and a line under *Tests needed* in Notes. Small additive edits outside *Files owned* that the change needs (a doc line naming a path, an ls-lint entry) are allowed: do them and list them in Notes.

## Acceptance

- [ ] All tests above pass or each skipped one has a reason; fix phases listed in Notes.

## Gates

- [ ] `pnpm typecheck:all`, `pnpm gates:rust`, the new tests, `pnpm format:check`. Before done: merge `origin/plan/bp-2` and run them again. Work left: `pnpm task status BP-2.8 blocked`, never done.

## Notes

## Log
