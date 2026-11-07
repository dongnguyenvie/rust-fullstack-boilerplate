---
title: "BP-2.2 Spec: rust-api and new-project option rules"
id: BP-2.2
kind: phase
plan: BP-2
status: todo
area: spec
model: opus
brainstorm: no
priority: P1
owner:
branch:
blocked_by: [BP-2.1]
specs: []
created: 2026-11-07
updated: 2026-11-07
order: 2
---

# BP-2.2 Spec: rust-api and new-project option rules

Plan: [BP-2](./plan)

## Goal

The engineering spec defines rust-api (stack, layout, contract conformance, gate) and the `pnpm new-project` options (apps list, refused combinations, what the script does and does not do), so BP-2.3..2.7 cite rule IDs.

## Spec

New `ENG-<n>` rules (next free numbers in `apps/specs/specs/boilerplate/engineering.md`); ENG-530 toolchain gains Rust; ENG-532 gates gain `check:rust`; ENG-538 skills list gains `new-project`.

## Files owned

- Modify: `apps/specs/specs/boilerplate/engineering.md` (new rules, edits to ENG-530 / ENG-532 / ENG-538), `apps/specs/specs/boilerplate/_index.md` only if its module or app map lists apps.
- Do not touch code or docs.

## Steps

1. Read the plan *Design* and *Decisions*: they are the content. Write one rule per concern: (a) rust-api stack and layout (`src/main.rs`, `src/config.rs`, `src/error.rs`, `src/routes/<module>.rs`, port 7002, reads the go-api schema, owns no migration); (b) contract conformance (go-api `openapi.yaml` is the source; every rust-api operation matches method, path, `operationId` and response schema; `pnpm check:rust-contract`); (c) rust-api gate (`pnpm check:rust`: fmt check, clippy `-D warnings`, cargo check; part of `typecheck:all`); (d) `pnpm new-project` options and refusals; (e) the `new-project` skill flow (intake §0 with options, brief, dry run, clone, `gh repo create` on yes, hand-off to `task-plan`).
2. Cite the new IDs in Notes as a table (rule → topic) so later phases copy them.
3. `pnpm lint:spec` (0 duplicates).

Always: commit on `task/bp-2-2` as you go (`<area>: <what>`, last line the phase id), merge `origin/plan/bp-2` (never rebase) before the final gate. No real tests (owner rule): a test you would write becomes a named skipped stub next to the code (Rust `#[test] #[ignore = "test ticket: <scenario>"]`, JS `it.todo("<scenario>")` / `test.todo`) and a line under *Tests needed* in Notes. Small additive edits outside *Files owned* that the change needs (a doc line naming a path, an ls-lint entry) are allowed: do them and list them in Notes.

## Acceptance

- [ ] Rules exist for (a)..(e) and the edited ENG-530 / ENG-532 / ENG-538; IDs listed in Notes.

## Gates

- [ ] `pnpm gates:spec`, `pnpm format:check`. Before done: merge `origin/plan/bp-2` and run them again. Work left: `pnpm task status BP-2.2 blocked`, never done.

## Notes

## Log
