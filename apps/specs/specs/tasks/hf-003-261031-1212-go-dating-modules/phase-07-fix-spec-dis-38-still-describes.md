---
title: "HF-3.7 Fix: Spec DIS-38 still describes Redis allowance windows and TEMPORARILY_UNAVAILABLE; Go counts allowances from swipes rows under the swiper lock"
id: HF-3.7
kind: phase
plan: HF-3
status: in-progress
area: spec
model: haiku
brainstorm: no
priority: P0
owner: task/hf-3-7
branch: plan/hf-2
blocked_by: []
fixes: HF-3.6
specs: []
created: 2026-10-31
updated: "2026-10-31"
order: 7
started: "2026-10-31"
---

# HF-3.7 Fix: Spec DIS-38 still describes Redis allowance windows and TEMPORARILY_UNAVAILABLE; Go counts allowances from swipes rows under the swiper lock

Plan: [HF-3](./plan) · found by [HF-3.6](./phase-06-tests-dating)

## Bug

- Failing test: <!-- the failing test: file and name, or the command -->
- Expected: DIS-30..41 describe the row-counted allowances; DIS-38 reworded
- Actual: DIS-38 names a Redis outage path that no longer exists (HF-3.2 Notes)

## Files owned

- Modify: <!-- the implementation files the fix touches; not the tests -->

## Steps

1. Reproduce from the failing test above (read it; run only that test if it is quick).
2. Fix the implementation code, never the test; a wrong test goes in *Notes* for HF-3.6.

## Gates

- [ ] <!-- fast checks only (pnpm format, pnpm format:check (code only: markdown is formatted by hand), the typecheck of the app touched; pnpm lint:spec for spec changes, pnpm check:docs for doc changes); HF-3.6 reruns the tests -->

## Notes

## Log

- 2026-10-31 todo → in-progress (task/hf-3-7)
