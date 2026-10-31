---
title: "HF-5.29 Tests: race, driver contracts on Redis, HTTP, load and multi-replica"
id: HF-5.29
kind: phase
plan: HF-5
status: done
area: test
model: opus
brainstorm: no
priority: P0
owner: task/hf-5-29
branch: plan/hf-5
blocked_by: [HF-5.27, HF-5.28, HF-5.10, HF-5.11, HF-5.5, HF-5.30, HF-5.31, HF-5.32, HF-5.33, HF-5.34, HF-5.35, HF-5.36, HF-5.37, HF-5.38]
specs: [ENG-36, ENG-37, ENG-81, ENG-91, ENG-102, ENG-103, ENG-350, ENG-352, ENG-355, ENG-471, ENG-474, ENG-480, ENG-484, ENG-486, ENG-488, ENG-510, ENG-517, ENG-567, ENG-569, ENG-571]
created: 2026-10-31
updated: "2026-10-31"
order: 29
started: "2026-10-31"
rerun: yes
minutes: 32
finished: "2026-10-31"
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

- [x] Every success criterion of the plan is checked with its evidence in *Notes*.

## Gates

- [x] All tests green; `pnpm gates:api`; `pnpm typecheck:all`.

## Notes

- TOTP steps are single-use (ACC-82, HF-5.7): a test that signs an admin in twice, or enrols and verifies, inside one 30 s step gets INVALID_TOTP; use a code of a later step (advance the clock or wait) — ENG-457's HTTP flow and module/admin/biz/auth_test.go included. Also cover: banned / suspended member token refused (ACC-36), an email challenge refused by verifyPhoneOtp (ACC-152), Facebook email of an existing member → IDENTITY_IN_USE (ACC-174), sample JWT key refused in production (ENG-576). (from HF-5.7)
- From HF-5.15: Top Picks compute is now ~0.4 s per viewer (was 87 ms; exact, daily batch) on 20k demo members; measure it in the load rerun and decide whether it needs a bound (fix phase if so). Deck query went 74 ms -> 9-10 ms. (from HF-5.15)
- From HF-5.32: auth biz VerifyOtp.Run (kind-less) stays only because auth/biz/service_test.go calls it; move that test to the Email/Phone verify and delete the kind-less Run. (from HF-5.32)
- Test DIS-3 with a member who has more than 5000 swipes (HF-5.33): no swiped card returns to the deck or Top Picks. (from HF-5.16)
- From HF-5.28: apps/api/scripts/test-stack.sh still sets the old sample JWT pair (refused in production only); switch it to a pair generated per stack or the empty-key throwaway path. apps/api/internal/app/deck_http_test.go:148 cites DIS-6, an undefined ID (lint:spec warns): cite the right DIS rule. (from HF-5.28)

### Run of 2026-10-31 (task/hf-5-29)

Commands: `pnpm --filter api test` (race), `pnpm --filter api test:drivers` (new: every
component suite with the stack's Postgres and Redis), `pnpm --filter api test:http` and
`TEST_STACK_MODE=cluster pnpm --filter api test:http` (DEPLOY_MODE=cluster, redis drivers). The
test stack now runs `go-ts-test-redis` on 56379; `scripts/test-stack.sh env cluster` prints the
cluster variables; its JWT keys are empty (the throwaway pair of ENG-576), the sample pair is gone.
Everything is green in both modes since the fix phases HF-5.35..38 (see *Rerun after HF-5.35..38*).

New or changed tests, by checklist item:

- Driver contracts on memory and Redis (cache, pub/sub, queue) and the outbox on Postgres ran
  against the stack (before, `test` skipped every Redis / Postgres suite). New cross-process
  tests: pub/sub fan-out between two clients (`pubsub/redis TestFanOutAcrossProcesses`), shared
  counters (`cache/redis TestSharedAcrossProcesses`), a job runs once across two workers and a
  per-minute tick runs once across three (`queue/redis cluster_test.go`, id
  `schedule:<id>:<tickUnix>`), and two relays over one outbox into one Redis queue run each
  listener once per event (`events/postgres TestListenerRunsOncePerEventAcrossProcesses`).
- Sanction transaction: `TestSanctionIsOneTransaction` forces a failure with a test trigger at the
  status update and at the actionTaken event insert: no action row, ban entry, event or status
  change survives, sessions stay. Promo audit: `TestPromoAuditInItsTransaction` (a failing audit
  insert leaves no promo code).
- ACC-36: `TestMemberTokenRefusedWhenBannedOrSuspended` (SUSPENDED, BANNED, DELETED with a live
  session, and a moderation suspension). Admin lockout under 9 parallel wrong passwords:
  `TestAdminLockoutUnderParallelAttempts`. TOTP replay: `module/admin/biz/auth_test.go` and
  `TestAdminSignInFlow` now use a later step and assert the spent step is refused (INVALID_TOTP).
- OTP kind: `TestOtpChallengeKinds` (HTTP, email challenge on verifyPhoneOtp is OTP_EXPIRED) and
  `TestVerifyOtp` (Phone on an email challenge); the kind-less `VerifyOtp.Run` is deleted and the
  auth harness verifies by Email. ACC-174: `TestFacebookEmailOfAnExistingMemberIsIdentityInUse`.
- Production refusals: `internal/config/config_test.go` (sample JWT key by fingerprint, missing
  pair, throwaway pair outside production, stub screening / face / SMS providers, deploy modes,
  workers off on the memory queue). An empty SMTP_HOST is refused since HF-5.35.
- Runtime: `TestReadyzFlips` (200, 503 when stopping and when the cache is down),
  `TestShutdownDrainsThenCloses1001` (Run: /readyz 503 and /healthz 200 during the drain, then
  1001), `TestRequestDeadline` (a row lock past REQUEST_TIMEOUT_MS answers 503 within the bound).
- Realtime: `TestBanClosesSocketsWith4001`, `TestPerMemberSocketCap4029` (cap 2, the third socket
  4029, a freed slot lets the member in), `TestSignOutClosesSocketWith4001` (since HF-5.36: that
  session's socket closes 4001, the member's other device stays open).
- DIS-3 beyond 5000 swipes: `TestDeckExclusionsBeyond5000Swipes` (oldest swipes on the real
  candidates then 5200 newer ones; neither deck nor Top Picks returns them). deck_http_test.go
  cites DIS-4 instead of DIS-6. `TestDeckShowsEligibleCandidatesOnly` now has its own map corner
  (it failed on a database full of earlier runs). The HTTP harness trusts one proxy hop and draws
  its client IP from crypto/rand: with the redis cache the per-IP OTP limit of one test reached
  the next (every test answered 429 in cluster mode).

Load and multi-replica rerun (laptop; my own copy of the review's client with two commands added
for the cluster checks; bench binaries built with a `go build -overlay` outside the repo that
logs every job run and makes `subscriptions-expiry-sweep` per-minute; 20 000 demo members within
15 km of HCMC plus 5 000 bench members at one point; DEPLOY_MODE=cluster on Redis):

| Check | Review | Now |
|---|---|---|
| 200 simultaneous mutual likes | pool froze in 7 of 10 bursts | 10 of 10 bursts (5 one-sided, 5 both at once): every request 200, max 1.22 s, exactly 1 match and 2 swipes per pair |
| deck c=10 | — | crowd shape: 75 rps, p50 127 ms, p99 239 ms, all 200 (before HF-5.37: 2 rps, p50 4.2 s); spread viewers: 69 rps, p50 95 ms, p99 2.55 s |
| deck c=200 | ~80 rps, p50 2.29 s | crowd shape: 74 rps, p50 2.63 s, p99 4.17 s, max 4.85 s, 1188 of 1188 200 (before HF-5.37: 200 of 200 503 at the 15 s deadline); one request alone 79 ms, 10 cards |
| Top Picks first compute | 0.4 s (HF-5.15, 20k) | 40 fresh viewers at once: 40 of 40 200, 2 computed in the request (max 0.60 s), 38 empty at once (p50 60 ms), 20 s later 38 of 38 have 10 picks from the one-viewer batch job (before HF-5.38: 1.42 s alone, burst p50 9.4 s) |
| 5000 sockets fan-out | 2000 of 2000, p50 56 ms, memory pub/sub | 2000 of 2000 over Redis, p50 44 ms; 30 009 goroutines and 566 MB heap with 5000 open (6 per socket), back to 29 after close |
| SIGTERM under load, redis queue | 1022 of 1500 jobs lost (memory queue) | drain 2 s: 1500 accepted, 1203 mail jobs ran before exit, 297 on the next worker, 0 lost, 0 twice, 200 of 200 sockets closed 1001 after the drain; no drain: 2631 accepted, 2631 ran, 0 lost |
| OTP verify across replicas | — | 40 of 40 (request on one api, verify on the other, both ways) |
| realtime across replicas | — | 15 of 15 and 10 of 10 each way (socket on one api, message sent on the other), p50 8 ms |
| per-minute schedule, 2 api + workers | — | 13 consecutive ticks, each ran once across 3 worker processes |
| event listener runs once | — | 8 290 listener jobs over the run, none ran twice; no job id ran twice |

Success criteria: mutual likes — met; cluster with two `api --worker=false` and workers — met
(OTP, realtime, schedule, listeners); SIGTERM loses no accepted job and sockets close 1001 — met;
4001 at once — met (ban, suspension, and sign-out of one session since HF-5.36); production
refusals — sample key, stubs and the log mailer (empty SMTP_HOST, since HF-5.35) met; module convention — `check:structure`
passes and a probe file reading `users` from `module/matches/storage` fails it with ENG-567 (and
ENG-489 for the non-dbtx query), `tabledebt/` is gone, `pnpm gen:check` passes; contract —
`check:openapi`, `pnpm typecheck:all`, `pnpm gen:check`, `pnpm check:docs` pass.

### Rerun after HF-5.35..38

Reran only what failed: `TestProductionRefusesStubsAndTheLogMailer/SMTP_HOST=` passes (HF-5.35);
`TestSignOutClosesSocketWith4001`, `TestBanClosesSocketsWith4001` and `TestPerMemberSocketCap4029`
pass on memory and cluster drivers (HF-5.36); the deck load at c=10 / c=200 in the crowd shape and
the 40-fresh-viewer Top Picks burst on a fresh bench (20 000 demo members plus 5 000 at one point,
one `api --worker=false` plus one `worker`, DEPLOY_MODE=cluster on Redis, plain binaries) are in the
table (HF-5.37, HF-5.38). Deck c=200 holds 74 rps against the review's ~80 on the same laptop
with every request answered and a full page of 10; no new bug. The `photos: blur for a liker
photo failed` warnings in the bench are the bench photos' fake storage keys (no S3 object).
Then `pnpm --filter api test` (race, 21 packages ok) and `pnpm typecheck:all` pass once; the
test stack is down.


## Log

- 2026-10-31 waiting for HF-5.34 too
- 2026-10-31 todo → in-progress (task/hf-5-29)
- 2026-10-31 in-progress → blocked (task/hf-5-29): waiting for HF-5.35
- 2026-10-31 waiting for HF-5.36 too
- 2026-10-31 waiting for HF-5.37 too
- 2026-10-31 waiting for HF-5.38 too
- 2026-10-31 blocked → in-progress (task/hf-5-29)
- 2026-10-31 in-progress → done (task/hf-5-29) in 32m: Rerun after HF-5.35..38: SMTP_HOST refusal and per-session sign-out 4001 tests pass (memory and cluster); deck crowd shape c=10 75 rps p50 127 ms, c=200 74 rps p50 2.63 s all 200; Top Picks 40 fresh viewers: 2 in-request, 38 empty then filled by the batch job within 20 s; full race suite and typecheck:all green
