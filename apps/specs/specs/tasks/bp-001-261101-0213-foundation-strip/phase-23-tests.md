---
title: "BP-1.23 Tests: foundation boots and passes"
id: BP-1.23
kind: phase
plan: BP-1
status: todo
area: test
model: sonnet
brainstorm: no
priority: P0
owner:
branch:
blocked_by: [BP-1.22, BP-1.29]
specs: []
created: 2026-11-01
updated: "2026-11-01"
order: 23
---

# BP-1.23 Tests: foundation boots and passes

Plan: [BP-1](./plan)

## Goal

The stripped foundation and demo modules pass the full verification; each bug becomes a fix phase.

## Spec

ENG-441, ENG-563, ENG-565.

## Files owned

- Fill the placeholders listed under *Tests needed* in BP-1.4..1.21; `internal/testutil`; `apps/api/internal/app/*_http_test.go`.

## Steps

1. Collect every *Tests needed* list. 2. `pnpm verify`; `apps/api/scripts/test-stack.sh up` then `pnpm --filter api test` and `test:http` (single and `env cluster`), `pnpm gen:check`, `pnpm e2e:web`; boot `pnpm --filter api dev` and `go run ./cmd/worker`. 3. Cover: sign-in methods, members directory, conversation gate (blocked refused), messages realtime, gallery, block/report, moderation ban/appeal, store verify + entitlement, admin. 4. Each failure in implementation code: `pnpm task fix BP-1.23 …`; stop the test stack at the end.

Always: commit on `task/bp-1-23` as you go (`<area>: <what>`, last line `BP-1.23`), merge `origin/plan/bp-1` (never rebase) before the final gate, push the branch `task/bp-1-23` to origin (never `plan/bp-1` / `master`). Placeholders only, no real tests (owner rule): a test you would write becomes a named skipped stub next to the code (Go `t.Skip("test ticket: <scenario>")`, TS `it.todo("<scenario>")`) and a line under *Tests needed* in Notes.

## Acceptance

- [ ] Full gates and test suites green, or fix phases filed.

## Gates

- [ ] `pnpm typecheck:all`, `pnpm verify`, `pnpm --filter api test:http`, `pnpm e2e:web`.

## Notes

- Stale tests from BP-1.13: internal/app/hardening_http_test.go promo codes (SUB-28), http_test.go swipe text, newMatch preference, gender/interestedIn PATCH, members_http_test.go birthday/gender columns. Plus BP-1.13 Tests needed list. (from BP-1.13)

## Log
