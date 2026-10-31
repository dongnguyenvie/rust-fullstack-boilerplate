---
title: "HF-5.5 API: Redis queue driver, schedules once per tick, deploy modes"
id: HF-5.5
kind: phase
plan: HF-5
status: done
area: api
model: opus
brainstorm: no
priority: P0
owner: task/hf-5-5
branch: plan/hf-5
blocked_by: [HF-5.3, HF-5.4]
specs: [ENG-36, ENG-37, ENG-81, ENG-91, ENG-102, ENG-103, ENG-350, ENG-352, ENG-355, ENG-471, ENG-474, ENG-480, ENG-484, ENG-486, ENG-488, ENG-510, ENG-517, ENG-567, ENG-569, ENG-571]
created: 2026-10-31
updated: "2026-10-31"
order: 5
started: "2026-10-31"
finished: "2026-10-31"
minutes: 18
---

# HF-5.5 API: Redis queue driver, schedules once per tick, deploy modes

Plan: [HF-5](./plan)

## Goal

`QUEUE_DRIVER=redis` runs jobs on asynq with the semantics of `component/queue`, schedules fire
once per tick across processes, and `DEPLOY_MODE` (D3) is enforced at boot.

## Spec

ENG-484..488, ENG-103, D3, D4.

## Files owned

- Create (start with `pnpm gen api:component queue redis`): `component/queue/redis/`,
  `internal/config/deploy.go`.
- Modify: `internal/app/drivers.go` (from HF-5.4), `internal/app/app.go` (worker guard only),
  `cmd/worker/main.go`, `cmd/api/main.go` (flags), `internal/testutil/contract/queue*`,
  `apps/api/.env.example`, `go.mod`, `go.sum`, `docker-compose.full-dev-deploy.yaml` (an api +
  worker split example in cluster mode).

## Steps

1. Map the interface: `Register` → asynq handler per name with `MaxRetry`, `Timeout`, and the
   backoff of `HandlerOptions.RetryDelay` through `RetryDelayFunc` by task type; `Permanent` →
   `asynq.SkipRetry`; `Enqueue(WithID)` → `asynq.TaskID`, on conflict leave a waiting / scheduled /
   active job alone and replace a completed or archived one (ENG-484, use the inspector);
   `EnqueueIn` → `ProcessIn`; `Cancel` → inspector delete of a pending / scheduled task.
2. Schedules (D4): the driver's own cron (robfig) in each worker process, tick claim `SET NX`,
   enqueue under `schedule:<id>:<tickUnix>`; at boot remove schedules no longer registered
   (ENG-486, keep a set of ids in Redis).
3. Dead jobs: archived after the last attempt, logged at `ERROR` (ENG-79).
4. Deploy modes (D3) in `internal/config/deploy.go`; `cmd/api --worker=false` with the memory
   queue refuses to boot; `single` + production logs the one-replica warning.
5. Graceful shutdown: `Shutdown` within the queue's budget from HF-5.3.

## Acceptance

- [x] The queue contract suite passes on Redis (run once by hand with a throwaway Redis).
- [x] Two `cmd/worker` processes on one Redis: an every-minute schedule runs once per minute (check
      by hand, note the result in *Notes*).

## Gates

- [ ] `pnpm gates:api`. Before done: `git merge plan/hf-5`, run it again.

## Notes

- HF-5.4 kept REDIS_QUEUE_DB in internal/config/redis.go for you; ENG-569 says REDIS_URL only: use REDIS_URL (db in the URL) and delete REDIS_QUEUE_DB unless asynq needs a separate DB. Extend config.validate (queue redis still refused) and buildDrivers in internal/app/drivers.go; gen api:component does not fit an existing component (write the driver by hand). (from HF-5.4)

- Contract suite by hand (2026-10-31, throwaway `redis:7-alpine` `go-ts-hf5-05-redis` on 16379,
  removed): `REDIS_URL=… go test -race ./component/queue/...` passes on memory (2s) and redis (25s,
  16 cases incl. the new "a finished id can be enqueued again", ENG-484). The suite gained
  `contract.QueueWithResolution(t, newQueue, res)`: asynq keeps delays and retries in whole seconds,
  so delays and waits grow by `res` (1s for redis, 0 = `contract.Queue` for memory).
- Two processes, one Redis (same day): no real module has an every-minute schedule and `cmd/worker`
  needs Postgres, so two OS processes of a throwaway probe on `component/queue/redis` (the
  `Register` / `Schedule` / `Start` path `cmd/worker` takes; deleted, not committed) ran
  `* * * * *` for 200 s: ticks 13:33, 13:34, 13:35 UTC each ran exactly once (`INCR` per job id = 1),
  claimed by pid 47703, 47703, 47702; one `queue:schedule:<id>:<tickUnix>` claim key per tick. A real
  two-`cmd/worker` run belongs to HF-5.29's multi-replica test.
- Decision recorded in plan *Decisions* (`pnpm task decide`): ENG-484 through the inspector (a
  completed or archived id is deleted and the enqueue retried once), whole-second delays, and a job
  cut off at the shutdown deadline retried without spending an attempt (except its last one, which
  asynq archives).
- Edited outside *Files owned*, as the HF-5.4 note asked: `internal/config/config.go` (the `Deploy`
  embed line, `QUEUE_DRIVER` joins the memory/redis check, one `validateDeploy()` call line) and
  `internal/config/redis.go` (`REDIS_QUEUE_DB` deleted: asynq shares the `REDIS_URL` database,
  ENG-569). The `pnpm task decide` call also wrote `plan.md`, committed on this branch.
- For HF-5.28 (docs): `docs/api-architecture.md:136` still lists `REDIS_HOST`, `REDIS_PASSWORD`,
  `REDIS_DB`, `REDIS_QUEUE_DB`; only `REDIS_URL` and `REDIS_KEY_PREFIX` exist now. Document
  `DEPLOY_MODE`, `queueredis.Options` (concurrency 4, poll 1s, asynq shutdown wait =
  `SHUTDOWN_TIMEOUT_MS`) and that the asynq queue is named `<REDIS_KEY_PREFIX>jobs`.
- For HF-5.6 (outbox relay): the relay is not part of this driver; it runs where `opts.Worker` is
  true, which `cmd/worker` and `cmd/api` (workers on) both set.
- Behaviour to know: the redis driver refuses `@every` schedules (ticks would not line up across
  processes) and applies `CRON_TZ=UTC` unless a spec names a zone; a job name with no handler fails
  and retries (exact names, not asynq's prefix-matching `ServeMux`); a name enqueued by a process
  that did not register it gets 25 retries. `cmd/worker` with `QUEUE_DRIVER=memory` still only warns
  (it would run the schedules a second time beside `cmd/api`); refusing it is not in ENG-488.
- repo-skills: `pnpm task decide` prints "commit plan.md on plan/hf-5", but a coordinated worker
  never commits on the plan branch; it should say "commit plan.md on your task branch" for a worker.

## Log

- 2026-10-31 todo → in-progress (task/hf-5-5)
- 2026-10-31 in-progress → done (task/hf-5-5) in 18m: QUEUE_DRIVER=redis on asynq (component/queue/redis), schedules once per tick via SET NX claims, DEPLOY_MODE single|cluster (internal/config/deploy.go) with the --worker=false+memory refusal and the single-in-production warning; contract suite passes on Redis, two-process every-minute check ran once per tick
