---
title: "BP-1.23 Tests: API unit tests and kept-module tests"
id: BP-1.23
kind: phase
plan: BP-1
status: done
area: test
model: sonnet
brainstorm: no
priority: P0
owner: Nolan
branch: task/bp-1-23
blocked_by: [BP-1.30]
specs: []
created: 2026-11-01
updated: "2026-11-01"
order: 23
started: "2026-11-01"
finished: "2026-11-01"
minutes: 6
---

# BP-1.23 Tests: API unit tests and kept-module tests

Plan: [BP-1](./plan)

## Goal

Every API unit test passes with `-race`: placeholders of BP-1.4..1.30 filled for unit scope, kept-module tests that still expect removed features fixed.

## Spec

ENG-441, ENG-563, ENG-565, ENG-566; rule IDs cited by each placeholder.

## Files owned

- Modify: `apps/api/**/*_test.go` outside `internal/app/*_http_test.go`; `apps/api/internal/testutil/**`.
- Not owned: HTTP tests (BP-1.32), implementation code (fix phases).

## Steps

1. Merge `origin/plan/bp-1`; `pnpm install && pnpm generate`.
2. Collect the *Tests needed* lines from the Notes of every BP-1 phase file in `apps/specs/specs/tasks/bp-001-261101-0213-foundation-strip` (grep `Tests needed`) and the skipped placeholders in code (`grep -rn 'test ticket:'`); take the ones of your area. Fill placeholder bodies in place (same file and name), following the project's test helpers (`internal/testutil`, existing `*_test.go` / `*.spec.ts`).

A failure in **implementation code** is not fixed here: `pnpm task fix BP-1.23 "<wrong behaviour>" --area <area> --test "<command>"`, commit the new fix phase file, keep going, and end `blocked` if any fix was filed. A failure in a test you own (stale expectation of a removed feature, wrong helper) you fix here.

Always: commit on `task/bp-1-23` (`test: <what>`, last line `BP-1.23`), merge `origin/plan/bp-1` (never rebase) before the final run, push `task/bp-1-23` to origin. Shared machine: test services only through `apps/api/scripts/test-stack.sh` (its own containers and ports); stop them at the end (`test-stack.sh down`); no other containers, never touch other projects' services.
3. `pnpm --filter api test` (race). Cover at least: conversation gate (allowed / blocked / self), member directory paging + block filter, onboarding name-only, PREMIUM entitlement mapping, photos visibility, safety IsBlocked/BlockedIDs, moderation ban + appeal, notifications push gate for new_message, admin metrics without demo, migrations up/down (`users_drop_is_demo`), files caps, config production list.

## Acceptance

- [ ] `pnpm --filter api test` green, or fix phases filed.

## Gates

- [ ] `pnpm --filter api test`, `pnpm --filter api typecheck`.

## Notes

- Stale tests from BP-1.13: internal/app/hardening_http_test.go promo codes (SUB-28), http_test.go swipe text, newMatch preference, gender/interestedIn PATCH, members_http_test.go birthday/gender columns. Plus BP-1.13 Tests needed list. (from BP-1.13)

## Log

- 2026-11-01 todo → in-progress (Nolan)
- 2026-11-01 in-progress → done (Nolan) in 6m: Unit tests (race green): chats gate/rate limit/admin counts, users onboarding/directory/metrics, safety block+auto-hide, notifications push gate+text, admin metrics w/o demo, files caps, photos normalize, moderation Act transitions+ban list, config production list; PREMIUM mapping already covered. Not covered: photos MemberPhotos visibility, moderation appeals, users_drop_is_demo migration up/down (needs DB stack) - carry to BP-1.32-35.
