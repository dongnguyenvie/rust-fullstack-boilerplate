---
title: "HF-2.9 Fix: OpenAPI dump panics: duplicate schema name Place (users biz.Place and profiles biz.Place)"
id: HF-2.9
kind: phase
plan: HF-2
status: done
area: api
model: sonnet
brainstorm: no
priority: P0
owner: task/hf-2-9
branch: plan/hf-2
blocked_by: []
fixes: HF-2.7
specs: []
created: 2026-10-31
updated: "2026-10-31"
order: 9
started: "2026-10-31"
finished: "2026-10-31"
---

# HF-2.9 Fix: OpenAPI dump panics: duplicate schema name Place (users biz.Place and profiles biz.Place)

Plan: [HF-2](./plan) · found by [HF-2.7](./phase-07-tests-foundation)

## Bug

- Failing test: pnpm --filter api openapi && pnpm --filter api check:openapi
- Expected: pnpm --filter api openapi writes openapi.yaml; one schema per name
- Actual: panic: duplicate name: Place, new type: biz.Place, existing type: biz.Place (internal/app/http.go:99), after merging HF-2.3 and HF-3.1

## Files owned

- Modify: <!-- the implementation files the fix touches; not the tests -->

## Steps

1. Reproduce from the failing test above (read it; run only that test if it is quick).
2. Fix the implementation code, never the test; a wrong test goes in *Notes* for HF-2.7.

## Gates

- [ ] <!-- fast checks only (pnpm format, pnpm format:check (code only: markdown is formatted by hand), the typecheck of the app touched; pnpm lint:spec for spec changes, pnpm check:docs for doc changes); HF-2.7 reruns the tests -->

## Notes

- Coordinator: the two types have the same shape. Preferred fix: profiles reuses `module/users/port`'s
  `Place` (a module may import another module's `port`, ENG-571) instead of declaring its own, so
  the document has one `Place`. Then add a guard so the next collision fails with a clear message
  instead of a panic: `check:openapi` (or `cmd/openapi`) recovers the huma panic and prints the two
  Go types and their packages. Owned: `module/profiles/**`, `apps/api/tools/checkopenapi/**`,
  `apps/api/cmd/openapi/**`.

## Log

- 2026-10-31 todo → in-progress (task/hf-2-9)
- 2026-10-31 in-progress → done (task/hf-2-9): profiles biz.Place renamed PassportPlace (users port.Place has lat/lng and no countryName, so reuse did not fit); cmd/openapi and check:openapi turn huma's duplicate-name panic into an error
