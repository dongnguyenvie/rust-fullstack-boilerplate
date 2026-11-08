---
title: "RB-3.21 Tests E: users module UseCases harness and the remaining users unit stubs"
id: RB-3.21
kind: phase
plan: RB-3
status: todo
area: test
model: sonnet
brainstorm: no
priority: P1
owner:
branch:
blocked_by: [RB-3.16]
specs: [ACC-1, ACC-30, ACC-90, ACC-100, ENG-580, ENG-592]
created: 2026-11-08
updated: 2026-11-08
order: 21
---

# RB-3.21 Tests E: users module UseCases harness and the remaining users unit stubs

Plan: [RB-3](./plan)

## Goal

`rb_mod_users` has a `UseCases` test harness (in-memory fakes, same pattern as the auth harness `crates/modules/auth/src/app/testing.rs` from RB-3.17) and each of its ~50 remaining `#[ignore = "test ticket: ..."]` use-case stubs is a real passing test or deleted as a duplicate of an existing test.

## Spec

<!-- Rule IDs this phase implements or adds. Code cites them. -->

## Brainstorm

<!-- Only when `brainstorm: yes`: before any code, 2–3 options with trade-offs, the one chosen and
     why. Delete this section when `brainstorm: no`. -->

## Files owned

<!-- Only these change. Shared wiring: per-owner files (one registration file per module) rather than
     one list two phases append to; a shared root file (package.json scripts, lockfile) names its owner. -->

- Create: `crates/modules/users/src/app/testing.rs` (`#[cfg(test)]`).
- Modify: the `#[cfg(test)] mod tests` blocks of the users use cases (stub bodies only).

## Steps

1. Read the auth harness and `rg 'test ticket' apps/rust-api/crates/modules/users`.
2. Write the users harness; fill each stub with a real assertion of the rule it names; transactional ones that need Postgres use the machine's test database as in the run notes; delete duplicates and say so in Notes.
3. Bugs in implementation code become fix phases (`pnpm task fix RB-3.21 ...`).

## Acceptance

- [ ] `rg 'test ticket' apps/rust-api/crates/modules/users` returns no ignored stub.
- [ ] `cargo test -p rb_mod_users` passes.

## Gates

- [ ] `pnpm gates:rust`, `pnpm format:check`. Before done: merge the plan branch and run them again.

## Notes

## Log
