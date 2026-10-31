---
title: "HF-4.10 Fix: pnpm gen api:operation / api:job / api:event cannot extend the 17 hand-written modules (no gen markers), and dead NestJS configs remain in packages/eslint-config (nest.js, ./nest-js) and packages/jest-config (src/nest.ts, ./nest)"
id: HF-4.10
kind: phase
plan: HF-4
status: in-progress
area: infra
model: sonnet
brainstorm: no
priority: P0
owner: task/hf-4-10
branch: plan/hf-2
blocked_by: []
fixes: HF-4.6
specs: []
created: 2026-10-31
updated: "2026-10-31"
order: 10
started: "2026-10-31"
---

# HF-4.10 Fix: pnpm gen api:operation / api:job / api:event cannot extend the 17 hand-written modules (no gen markers), and dead NestJS configs remain in packages/eslint-config (nest.js, ./nest-js) and packages/jest-config (src/nest.ts, ./nest)

Plan: [HF-4](./plan) · found by [HF-4.6](./phase-06-tests)

## Bug

- Failing test: pnpm gen:check
- Expected: every module under apps/api/module has the markers the Go generators use, so pnpm gen api:operation <module> <name> works on any module (try one, revert); the dead nest configs, their exports and README lines are deleted
- Actual: generators stop at modules without markers (HF-4.5 Notes); nest configs unused

## Files owned

- Modify: <!-- the implementation files the fix touches; not the tests -->

## Steps

1. Reproduce from the failing test above (read it; run only that test if it is quick).
2. Fix the implementation code, never the test; a wrong test goes in *Notes* for HF-4.6.

## Gates

- [ ] <!-- fast checks only (pnpm format, pnpm format:check (code only: markdown is formatted by hand), the gates of the app touched: api `pnpm check:go` (pnpm --filter api format:check, lint, typecheck, check:structure, check:openapi, check:enums, check:user-data, check:migrations), web `pnpm --filter web check-types` and `pnpm check:api:web`, mobile `pnpm --filter mobile typecheck` and `pnpm check:api:mobile`; pnpm lint:spec for spec changes, pnpm check:docs for doc changes); HF-4.6 reruns the tests -->

## Notes

## Log

- 2026-10-31 todo → in-progress (task/hf-4-10)
