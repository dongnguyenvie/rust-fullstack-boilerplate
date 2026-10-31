---
title: "HF-5.5 API: Redis queue driver, schedules once per tick, deploy modes"
id: HF-5.5
kind: phase
plan: HF-5
status: in-progress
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
started_at: "2026-10-31T13:20:59.198Z"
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

- [ ] The queue contract suite passes on Redis (run once by hand with a throwaway Redis).
- [ ] Two `cmd/worker` processes on one Redis: an every-minute schedule runs once per minute (check
      by hand, note the result in *Notes*).

## Gates

- [ ] `pnpm gates:api`. Before done: `git merge plan/hf-5`, run it again.

## Notes

- HF-5.4 kept REDIS_QUEUE_DB in internal/config/redis.go for you; ENG-569 says REDIS_URL only: use REDIS_URL (db in the URL) and delete REDIS_QUEUE_DB unless asynq needs a separate DB. Extend config.validate (queue redis still refused) and buildDrivers in internal/app/drivers.go; gen api:component does not fit an existing component (write the driver by hand). (from HF-5.4)

## Log

- 2026-10-31 todo → in-progress (task/hf-5-5)
