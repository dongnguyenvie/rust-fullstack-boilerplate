---
title: "RB-5.10 Fix: rb_app boot test and appconfig router_operations fail on the merged plan"
id: RB-5.10
kind: phase
plan: RB-5
status: todo
area: rust
model: sonnet
brainstorm: no
priority: P1
owner:
branch:
blocked_by: []
fixes: RB-5.7
specs: [ENG-342, APP-15, NTF-1, NTF-7, MKT-1, MKT-7]
created: 2026-11-08
updated: 2026-11-08
order: 10
---

# RB-5.10 Fix: rb_app boot test and appconfig router_operations fail on the merged plan

Plan: [RB-5](./plan) · found by [RB-5.7](./phase-07-tests-b-uploads-push-delivery-webhooks)

## Bug

- Failing test: cargo test -p rb_app run_boots_and_shuts_down; cargo test -p rb_mod_appconfig router_operations
- Expected: pass
- Actual: cargo test --workspace: two tests fail outside the RB-5 modules: rb_app run_boots_and_shuts_down and appconfig router_operations (reported by the RB-5.6 test worker on plan/rb-3 after RB-6.1/7.x merges). Find the cause (probably a module or adapter registered in rb_app that needs config/a collaborator the boot test does not provide, or a router test whose expected operation list is stale) and fix the code or the test expectation, keeping the Go contract as the truth: fail

## Files owned

- Modify: <!-- the implementation files the fix touches; not the tests -->

## Steps

1. Reproduce from the failing test above (read it; run only that test if it is quick).
2. Fix the implementation code, never the test; a wrong test goes in *Notes* for RB-5.7.
3. A failure caused by the environment (a missing generated file, a service not running) is not this
   bug: rebuild it and say so in *Notes*.

## Gates

- [ ] <!-- fast checks only (`pnpm gates:rust`); RB-5.7 reruns the tests -->

## Notes

## Log
