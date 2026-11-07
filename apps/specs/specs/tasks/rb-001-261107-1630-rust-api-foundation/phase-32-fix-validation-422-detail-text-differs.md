---
title: "RB-1.32 Fix: Validation 422 detail text differs from Go"
id: RB-1.32
kind: phase
plan: RB-1
status: todo
area: rust
model: sonnet
brainstorm: no
priority: P0
owner:
branch:
blocked_by: []
fixes: RB-1.30
specs: []
created: 2026-11-07
updated: 2026-11-07
order: 32
---

# RB-1.32 Fix: Validation 422 detail text differs from Go

Plan: [RB-1](./plan) · found by [RB-1.30](./phase-30-tests-http-wiring)

## Bug

- Failing test: apps/rust-api/crates/app/tests/go_parity.rs › go_and_rust_answer_the_same
- Expected: detail "validation failed", errors [{message "expected value to be one of IOS, ANDROID, WEB", location "query.platform", value "PLAN9"}]
- Actual: 422 validation detail and errors wording differs from Go for a bad query or path enum: detail and message carry serde text "Failed to deserialize query string: platform: unknown variant", location "query", no value

## Files owned

- Modify: <!-- the implementation files the fix touches; not the tests -->

## Steps

1. Reproduce from the failing test above (read it; run only that test if it is quick).
2. Fix the implementation code, never the test; a wrong test goes in *Notes* for RB-1.30.
3. A failure caused by the environment (a missing generated file, a service not running) is not this
   bug: rebuild it and say so in *Notes*.

## Gates

- [ ] <!-- fast checks only (`pnpm gates:rust`); RB-1.30 reruns the tests -->

## Notes

## Log
