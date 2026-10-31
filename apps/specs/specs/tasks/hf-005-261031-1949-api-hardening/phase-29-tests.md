---
title: "HF-5.29 Tests: race, driver contracts on Redis, HTTP, load and multi-replica"
id: HF-5.29
kind: phase
plan: HF-5
status: blocked
area: test
model: opus
brainstorm: no
priority: P0
owner: task/hf-5-29
branch: plan/hf-5
blocked_by: [HF-5.27, HF-5.28, HF-5.10, HF-5.11, HF-5.5, HF-5.30, HF-5.31, HF-5.32, HF-5.33, HF-5.34, HF-5.35, HF-5.36]
specs: [ENG-36, ENG-37, ENG-81, ENG-91, ENG-102, ENG-103, ENG-350, ENG-352, ENG-355, ENG-471, ENG-474, ENG-480, ENG-484, ENG-486, ENG-488, ENG-510, ENG-517, ENG-567, ENG-569, ENG-571]
created: 2026-10-31
updated: "2026-10-31"
order: 29
started: "2026-10-31"
rerun: yes
minutes: 19
---

# HF-5.29 Tests: race, driver contracts on Redis, HTTP, load and multi-replica

Plan: [HF-5](./plan)

## Goal

The plan's success criteria are proven by tests and one load run; every bug found in
implementation code becomes a fix phase (`pnpm task fix HF-5.29 …`).

## Spec

Every rule of the plan; *API tests* rules ENG-441..445, ENG-565, ENG-566.

## Files owned

- Create / modify: `*_test.go` under `apps/api`, `internal/testutil/contract/*`,
  `apps/api/scripts/test-stack.sh` (add a `go-ts-test-redis` container on a free port, e.g. 56379;
  never laradock's 6379), `apps/api/package.json` scripts only if a test command is missing.

## Steps

1. `pnpm --filter api test` (race) and `pnpm --filter api test:http` on the test stack, memory
   drivers and again with `DEPLOY_MODE=cluster` + Redis drivers.
2. Contract suites for cache, pub/sub, queue and events against memory and Redis.
3. Unit / HTTP tests for: the sanction transaction, the promo audit in its transaction, member token
   refusal of BANNED / SUSPENDED, admin lockout under parallel attempts, TOTP replay, OTP kind,
   sample-key refusal, `/readyz` flip, request timeout, socket close 4001 on sign-out and ban,
   per-member cap 4029.
4. Load rerun: the HF-5 review harness lives in the coordinator's scratchpad
   (`/private/tmp/claude-501/-Users-nolan-Desktop-project-all-01-work-freelancer-heart-flint-workspace-heart-flint-platform/bbc3414c-2a37-439b-9774-ea889d73e119/scratchpad/bench`,
   load client in `client/`); copy what you need into your own scratch directory, not the repo.
   Rerun: 200 simultaneous mutual likes (no freeze, one match per pair), deck at c=10/200, 5000
   sockets fan-out, SIGTERM under load with Redis queue (0 accepted jobs lost), two api replicas +
   one worker: OTP verify across replicas, realtime across replicas, a per-minute schedule runs once,
   an event listener runs once.
5. Write the numbers in *Notes* next to the review's (pool freeze 7/10 bursts, deck ~80 rps, 1022 of
   1500 jobs lost).
6. `pnpm typecheck:all`, `pnpm gen:check`; tear the stack down.

## Acceptance

- [ ] Every success criterion of the plan is checked with its evidence in *Notes*.

## Gates

- [ ] All tests green; `pnpm gates:api`; `pnpm typecheck:all`.

## Notes

- TOTP steps are single-use (ACC-82, HF-5.7): a test that signs an admin in twice, or enrols and verifies, inside one 30 s step gets INVALID_TOTP; use a code of a later step (advance the clock or wait) — ENG-457's HTTP flow and module/admin/biz/auth_test.go included. Also cover: banned / suspended member token refused (ACC-36), an email challenge refused by verifyPhoneOtp (ACC-152), Facebook email of an existing member → IDENTITY_IN_USE (ACC-174), sample JWT key refused in production (ENG-576). (from HF-5.7)
- From HF-5.15: Top Picks compute is now ~0.4 s per viewer (was 87 ms; exact, daily batch) on 20k demo members; measure it in the load rerun and decide whether it needs a bound (fix phase if so). Deck query went 74 ms -> 9-10 ms. (from HF-5.15)
- From HF-5.32: auth biz VerifyOtp.Run (kind-less) stays only because auth/biz/service_test.go calls it; move that test to the Email/Phone verify and delete the kind-less Run. (from HF-5.32)
- Test DIS-3 with a member who has more than 5000 swipes (HF-5.33): no swiped card returns to the deck or Top Picks. (from HF-5.16)
- From HF-5.28: apps/api/scripts/test-stack.sh still sets the old sample JWT pair (refused in production only); switch it to a pair generated per stack or the empty-key throwaway path. apps/api/internal/app/deck_http_test.go:148 cites DIS-6, an undefined ID (lint:spec warns): cite the right DIS rule. (from HF-5.28)

## Log

- 2026-10-31 waiting for HF-5.34 too
- 2026-10-31 todo → in-progress (task/hf-5-29)
- 2026-10-31 in-progress → blocked (task/hf-5-29): waiting for HF-5.35
- 2026-10-31 waiting for HF-5.36 too
