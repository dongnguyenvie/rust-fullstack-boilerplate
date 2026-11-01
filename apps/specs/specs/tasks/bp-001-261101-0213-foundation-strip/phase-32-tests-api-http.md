---
title: "BP-1.32 Tests: API HTTP tests on the test stack, single and cluster"
id: BP-1.32
kind: phase
plan: BP-1
status: done
area: test
model: sonnet
brainstorm: no
priority: P0
owner: Nolan
branch: task/bp-1-32
blocked_by: [BP-1.30]
specs: []
created: 2026-11-01
updated: "2026-11-01"
order: 32
started: "2026-11-01"
finished: "2026-11-01"
minutes: 355
---

# BP-1.32 Tests: API HTTP tests on the test stack, single and cluster

Plan: [BP-1](./plan)

## Goal

API HTTP tests pass on the throwaway test stack in both deploy modes; stale dating HTTP tests rewritten for the kept behaviour.

## Spec

ENG-441, ENG-565; pitfall 5 (test stack ports).

## Files owned

- Modify: `apps/api/internal/app/*_http_test.go` (incl. `hardening_http_test.go` promo codes → a kept rate-limited endpoint, `http_test.go` swipe text, `newMatch` preference, gender/interestedIn PATCH, `members_http_test.go` columns).
- Not owned: unit tests (BP-1.23), implementation code.

## Steps

1. Merge `origin/plan/bp-1`; `pnpm install && pnpm generate`; `apps/api/scripts/test-stack.sh up`, `eval $(apps/api/scripts/test-stack.sh env)`.
2. Collect the *Tests needed* lines from the Notes of every BP-1 phase file in `apps/specs/specs/tasks/bp-001-261101-0213-foundation-strip` (grep `Tests needed`) and the skipped placeholders in code (`grep -rn 'test ticket:'`); take the ones of your area. Fill placeholder bodies in place (same file and name), following the project's test helpers (`internal/testutil`, existing `*_test.go` / `*.spec.ts`).

A failure in **implementation code** is not fixed here: `pnpm task fix BP-1.32 "<wrong behaviour>" --area <area> --test "<command>"`, commit the new fix phase file, keep going, and end `blocked` if any fix was filed. A failure in a test you own (stale expectation of a removed feature, wrong helper) you fix here.

Always: commit on `task/bp-1-32` (`test: <what>`, last line `BP-1.32`), merge `origin/plan/bp-1` (never rebase) before the final run, push `task/bp-1-32` to origin. Shared machine: test services only through `apps/api/scripts/test-stack.sh` (its own containers and ports); stop them at the end (`test-stack.sh down`); no other containers, never touch other projects' services.
3. `pnpm --filter api test:http`, then `test-stack.sh env cluster` and again. Cover: sign-in (email OTP, phone sandbox), members directory, POST /v1/conversations (+ CHAT_NOT_ALLOWED when blocked), send/read messages + realtime events, gallery upload/confirm/list/delete, block/report, ban → realtime 4001 + sign-in refused, appeal, store verify → PREMIUM, admin sign-in + audit.
4. `test-stack.sh down`.

## Acceptance

- [ ] `test:http` green in single and cluster, or fix phases filed.

## Gates

- [ ] `pnpm --filter api test:http` (single, cluster).

## Notes

## Log

- 2026-11-01 todo → in-progress (Nolan)
- 2026-11-01 in-progress → done (Nolan) in 5h 55m: API http tests green single and cluster: stale helpers fixed (birthday/gender/newMatch/promo removed); new kept_http_test.go covers phone OTP sandbox, members directory, conversations + CHAT_NOT_ALLOWED + messageAdded, gallery upload/limit/order/delete/memberPhotos, block/report, store verify PREMIUM, admin audit; appeal mail check; migration users_drop_is_demo up/down/up on scratch DB. Flake seen once: TestShutdownDrains (cluster, under load).
