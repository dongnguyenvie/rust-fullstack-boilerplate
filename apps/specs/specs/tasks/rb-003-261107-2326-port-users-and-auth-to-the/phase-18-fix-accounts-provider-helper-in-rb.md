---
title: "RB-3.18 Fix: accounts_provider helper in rb_mod_auth removes the double auth build"
id: RB-3.18
kind: phase
plan: RB-3
status: todo
area: rust
model: sonnet
brainstorm: no
priority: P1
owner:
branch:
blocked_by: []
fixes: RB-3.12
specs: [ACC-1, ACC-30, ACC-90, ACC-100, ENG-580, ENG-592]
created: 2026-11-08
updated: 2026-11-08
order: 18
---

# RB-3.18 Fix: accounts_provider helper in rb_mod_auth removes the double auth build

Plan: [RB-3](./plan) · found by [RB-3.12](./phase-12-tests-c-close-rb-3-adapters)

## Bug

- Failing test: apps/rust-api/crates/app/src/adapters/users_auth.rs › accounts
- Expected: one auth module build; accounts_provider(deps, consumers) like consent_provider
- Actual: users_auth adapter builds the auth module a second time (TODO(RB-3.5) names a done phase): AuthModule::new called again, guard binding logs on second build

## Files owned

- Modify: <!-- the implementation files the fix touches; not the tests -->

## Steps

1. Reproduce from the failing test above (read it; run only that test if it is quick).
2. Fix the implementation code, never the test; a wrong test goes in *Notes* for RB-3.12.
3. A failure caused by the environment (a missing generated file, a service not running) is not this
   bug: rebuild it and say so in *Notes*.

## Gates

- [ ] <!-- fast checks only (`pnpm gates:rust`); RB-3.12 reruns the tests -->

## Notes

## Log
