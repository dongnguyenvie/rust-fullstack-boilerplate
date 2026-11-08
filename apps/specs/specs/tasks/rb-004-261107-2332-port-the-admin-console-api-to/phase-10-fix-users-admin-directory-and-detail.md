---
title: "RB-4.10 Fix: Users admin directory and detail provider for adminUsers"
id: RB-4.10
kind: phase
plan: RB-4
status: todo
area: rust
model: sonnet
brainstorm: no
priority: P1
owner:
branch:
blocked_by: []
fixes: RB-4.6
specs: [ADM-1, ADM-4, ADM-15, ADM-40, ACC-80, APP-8]
created: 2026-11-08
updated: 2026-11-08
order: 10
---

# RB-4.10 Fix: Users admin directory and detail provider for adminUsers

Plan: [RB-4](./plan) · found by [RB-4.6](./phase-06-tests-a-admin-contract-parity-with)

## Bug

- Failing test: pnpm gates:rust && pnpm check:rust-contract
- Expected: adminUsers returns members
- Actual: adminUsers/adminUser (RB-4.4) return nothing real: the users module has no admin directory or detail-section provider, so crates/app/src/adapters/admin_users.rs is a no-op marked TODO(users-admin-directory). Add the users provider (directory search with Go filters, detail section) in rb_mod_users and wire it in the adapter; also add the shared PageInfo schema so users/admin pages do not duplicate it (check:schema-names). Other section slots keep their TODO(RB-7.x).: no-op adapter

## Files owned

- Modify: <!-- the implementation files the fix touches; not the tests -->

## Steps

1. Reproduce from the failing test above (read it; run only that test if it is quick).
2. Fix the implementation code, never the test; a wrong test goes in *Notes* for RB-4.6.
3. A failure caused by the environment (a missing generated file, a service not running) is not this
   bug: rebuild it and say so in *Notes*.

## Gates

- [ ] <!-- fast checks only (`pnpm gates:rust`); RB-4.6 reruns the tests -->

## Notes

## Log
