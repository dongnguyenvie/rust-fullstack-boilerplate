---
title: "HF-4.9 Fix: reports-tab.vue uses NuxtLink without an explicit import (check:web-structure R6), so web check-types fails"
id: HF-4.9
kind: phase
plan: HF-4
status: in-progress
area: web
model: haiku
brainstorm: no
priority: P0
owner: task/hf-4-9
branch: plan/hf-2
blocked_by: []
fixes: HF-4.6
specs: []
created: 2026-10-31
updated: "2026-10-31"
order: 9
started: "2026-10-31"
---

# HF-4.9 Fix: reports-tab.vue uses NuxtLink without an explicit import (check:web-structure R6), so web check-types fails

Plan: [HF-4](./plan) · found by [HF-4.6](./phase-06-tests)

## Bug

- Failing test: pnpm check:web-structure && pnpm --filter web check-types
- Expected: every web gate green
- Actual: R6: app/views/admin/users/[id]/reports-tab.vue <NuxtLink> has no import (after HF-4.8)

## Files owned

- Modify: <!-- the implementation files the fix touches; not the tests -->

## Steps

1. Reproduce from the failing test above (read it; run only that test if it is quick).
2. Fix the implementation code, never the test; a wrong test goes in *Notes* for HF-4.6.

## Gates

- [ ] <!-- fast checks only (pnpm format, pnpm format:check (code only: markdown is formatted by hand), the typecheck of the app touched; pnpm lint:spec for spec changes, pnpm check:docs for doc changes); HF-4.6 reruns the tests -->

## Notes

## Log

- 2026-10-31 todo → in-progress (task/hf-4-9)
