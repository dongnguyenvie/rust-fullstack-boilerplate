---
title: "HF-4.8 Fix: Web admin uses the member legal service and dropped the member detail bits (ban list, reports made, photo screening) for lack of typed API"
id: HF-4.8
kind: phase
plan: HF-4
status: done
area: web
model: sonnet
brainstorm: no
priority: P0
owner: task/hf-4-8
branch: plan/hf-2
blocked_by: [HF-4.7]
fixes: HF-4.6
specs: []
created: 2026-10-31
updated: "2026-10-31"
order: 8
started: "2026-10-31"
finished: "2026-10-31"
---

# HF-4.8 Fix: Web admin uses the member legal service and dropped the member detail bits (ban list, reports made, photo screening) for lack of typed API

Plan: [HF-4](./plan) · found by [HF-4.6](./phase-06-tests)

## Bug

- Failing test: <!-- the failing test: file and name, or the command -->
- Expected: admin legal page uses the new admin read; member detail tabs show every field of the typed sections again
- Actual: HF-4.2 workarounds

## Files owned

- Modify: <!-- the implementation files the fix touches; not the tests -->

## Steps

1. Reproduce from the failing test above (read it; run only that test if it is quick).
2. Fix the implementation code, never the test; a wrong test goes in *Notes* for HF-4.6.

## Gates

- [ ] <!-- fast checks only (pnpm format, pnpm format:check (code only: markdown is formatted by hand), the typecheck of the app touched; pnpm lint:spec for spec changes, pnpm check:docs for doc changes); HF-4.6 reruns the tests -->

## Notes

## Log

- 2026-10-31 todo → in-progress (task/hf-4-8)
- 2026-10-31 in-progress → done (task/hf-4-8): Admin legal page reads adminLegalDocument; member detail built from typed AdminUserSections (ban list, reports made with reported member id only, photo screenings merged per photo). web typechecks clean.
