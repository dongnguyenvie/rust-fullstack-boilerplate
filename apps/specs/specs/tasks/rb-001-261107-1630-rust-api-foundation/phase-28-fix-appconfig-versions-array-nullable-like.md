---
title: "RB-1.28 Fix: appconfig: versions array nullable like the Go contract"
id: RB-1.28
kind: phase
plan: RB-1
status: todo
area: rust
model: haiku
brainstorm: no
priority: P0
owner:
branch:
blocked_by: []
fixes: RB-1.20
specs: []
created: 2026-11-07
updated: 2026-11-07
order: 28
---

# RB-1.28 Fix: appconfig: versions array nullable like the Go contract

Plan: [RB-1](./plan) · found by [RB-1.20](./phase-20-tests)

## Bug

- Failing test: <!-- the failing test: file and name, or the command -->
- Expected: the schema of the versions field in rb_mod_appconfig http DTOs matches apps/api/openapi.yaml exactly (nullable), and the handler serialises an empty list the way Go does (read the Go handler: null vs []); pnpm --filter rust-api openapi shows the same schema
- Actual: the appconfig legal versions array is not nullable in the Rust OpenAPI while the Go contract (apps/api/openapi.yaml) marks it nullable: non-nullable array

## Files owned

- Modify: <!-- the implementation files the fix touches; not the tests -->

## Steps

1. Reproduce from the failing test above (read it; run only that test if it is quick).
2. Fix the implementation code, never the test; a wrong test goes in *Notes* for RB-1.20.
3. A failure caused by the environment (a missing generated file, a service not running) is not this
   bug: rebuild it and say so in *Notes*.

## Gates

- [ ] <!-- fast checks only (`pnpm gates:rust`); RB-1.20 reruns the tests -->

## Notes

## Log
