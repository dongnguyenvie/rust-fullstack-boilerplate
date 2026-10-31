---
title: "HF-2.11 Fix: adminSetAccountRole PUT /v1/admin/accounts/{id}/role does not declare its id path parameter, so openapi.yaml is invalid"
id: HF-2.11
kind: phase
plan: HF-2
status: in-progress
area: api
model: haiku
brainstorm: no
priority: P0
owner: task/hf-2-11
branch: plan/hf-2
blocked_by: []
fixes: HF-2.7
specs: []
created: 2026-10-31
updated: "2026-10-31"
order: 11
started: "2026-10-31"
---

# HF-2.11 Fix: adminSetAccountRole PUT /v1/admin/accounts/{id}/role does not declare its id path parameter, so openapi.yaml is invalid

Plan: [HF-2](./plan) · found by [HF-2.7](./phase-07-tests-foundation)

## Bug

- Failing test: pnpm --filter api check:openapi
- Expected: every path template parameter is declared on its operation; check:openapi fails when one is missing; Orval runs without unsafeDisableValidation
- Actual: adminSetAccountRole lacks the id parameter; apps/mobile/orval.config.ts needs unsafeDisableValidation (HF-4.3)

## Files owned

- Modify: <!-- the implementation files the fix touches; not the tests -->

## Steps

1. Reproduce from the failing test above (read it; run only that test if it is quick).
2. Fix the implementation code, never the test; a wrong test goes in *Notes* for HF-2.7.

## Gates

- [ ] <!-- fast checks only (pnpm format, pnpm format:check (code only: markdown is formatted by hand), the typecheck of the app touched; pnpm lint:spec for spec changes, pnpm check:docs for doc changes); HF-2.7 reruns the tests -->

## Notes

- Coordinator: fix the input struct in `module/admin/transport/http` (the id must be a huma `path`
  field), add the "path template parameter declared" rule to `tools/checkopenapi`, and remove
  `unsafeDisableValidation: true` from `apps/mobile/orval.config.ts` (and `apps/web/orval.config.ts`
  if HF-4.1 added it) once `pnpm --filter mobile api:generate` runs without it. Owned:
  `apps/api/module/admin/transport/http/**`, `apps/api/tools/checkopenapi/**`, the two
  `orval.config.ts` lines.

## Log

- 2026-10-31 todo → in-progress (task/hf-2-11)
