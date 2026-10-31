---
title: "HF-4.12 Fix: pnpm --filter api seed:demo fails: demo member insert passes interested_in as a record instead of text[]"
id: HF-4.12
kind: phase
plan: HF-4
status: done
area: api
model: haiku
brainstorm: no
priority: P0
owner: task/hf-4-12
branch: plan/hf-2
blocked_by: []
fixes: HF-4.6
specs: []
created: 2026-10-31
updated: "2026-10-31"
order: 12
started: "2026-10-31"
finished: "2026-10-31"
---

# HF-4.12 Fix: pnpm --filter api seed:demo fails: demo member insert passes interested_in as a record instead of text[]

Plan: [HF-4](./plan) · found by [HF-4.6](./phase-06-tests)

## Bug

- Failing test: pnpm --filter api seed:demo
- Expected: demo members demo-1..N inserted
- Actual: demo member 1: ERROR: column "interested_in" is of type text[] but expression is of type record (SQLSTATE 42804) (apps/api/cmd/seed/demo.go:315-318, pickInterestedIn)

## Files owned

- Modify: <!-- the implementation files the fix touches; not the tests -->

## Steps

1. Reproduce from the failing test above (read it; run only that test if it is quick).
2. Fix the implementation code, never the test; a wrong test goes in *Notes* for HF-4.6.

## Gates

- [ ] <!-- fast checks only (pnpm format, pnpm format:check (code only: markdown is formatted by hand), the gates of the app touched: api `pnpm check:go` (pnpm --filter api format:check, lint, typecheck, check:structure, check:openapi, check:enums, check:user-data, check:migrations), web `pnpm --filter web check-types` and `pnpm check:api:web`, mobile `pnpm --filter mobile typecheck` and `pnpm check:api:mobile`; pnpm lint:spec for spec changes, pnpm check:docs for doc changes); HF-4.6 reruns the tests -->

## Notes

## Log

- 2026-10-31 todo → in-progress (task/hf-4-12)
- 2026-10-31 in-progress → done (task/hf-4-12): seed:demo inserts interested_in and profiles.interests as pq.StringArray (text[]); pnpm --filter api seed:demo seeds 200 demo members on the test stack, 200/200 rows with interested_in and interests set
