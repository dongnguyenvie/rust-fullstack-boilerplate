---
title: "RB-4.12 Fix: Rename adminUsers query param to hasOpenReport"
id: RB-4.12
kind: phase
plan: RB-4
status: todo
area: rust
model: haiku
brainstorm: no
priority: P1
owner:
branch:
blocked_by: []
fixes: RB-4.6
specs: [ADM-1, ADM-4, ADM-15, ADM-40, ACC-80, APP-8]
created: 2026-11-08
updated: 2026-11-08
order: 12
---

# RB-4.12 Fix: Rename adminUsers query param to hasOpenReport

Plan: [RB-4](./plan) · found by [RB-4.6](./phase-06-tests-a-admin-contract-parity-with)

## Bug

- Failing test: apps/rust-api/tools/check_contract (pnpm check:rust-contract): GET /v1/admin/users params
- Expected: query:hasOpenReport like Go (apps/api/openapi.yaml)
- Actual: adminUsers query param is named has_open_report in Rust; the Go contract (and clients) call it hasOpenReport: query:has_open_report, so ?hasOpenReport=true is ignored by Rust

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
