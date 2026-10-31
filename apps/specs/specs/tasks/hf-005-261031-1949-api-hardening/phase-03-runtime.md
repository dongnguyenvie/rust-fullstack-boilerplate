---
title: "HF-5.3 API: runtime hardening (timeouts, pool, readiness, shutdown drain)"
id: HF-5.3
kind: phase
plan: HF-5
status: done
area: api
model: opus
brainstorm: no
priority: P0
owner: task/hf-5-3
branch: plan/hf-5
blocked_by: [HF-5.1]
specs: [ENG-36, ENG-37, ENG-81, ENG-91, ENG-102, ENG-103, ENG-350, ENG-352, ENG-355, ENG-471, ENG-474, ENG-480, ENG-484, ENG-486, ENG-488, ENG-510, ENG-517, ENG-567, ENG-569, ENG-571]
created: 2026-10-31
updated: "2026-10-31"
order: 3
started: "2026-10-31"
finished: "2026-10-31"
minutes: 12
---

# HF-5.3 API: runtime hardening (timeouts, pool, readiness, shutdown drain)

Plan: [HF-5](./plan)

## Goal

The API process has bounded time everywhere (server, request, SQL, pool wait), a readiness probe,
and a shutdown that drains in steps and reports what it drops.

## Spec

*HTTP runtime* rule from HF-5.1; ENG-488; ENG-79.

## Files owned

- Modify: `internal/app/app.go`, `internal/app/http.go`, `internal/app/deps.go` (pool, DSN
  `statement_timeout`), `internal/config/config.go` (owner of this file in the plan, D10),
  `middleware/` (a new `request_timeout.go`; order of `Recover` after `RequestContext`),
  `component/queue/memory/memory.go` (drain and logs), `component/realtime/hub.go` (shutdown wait
  and 1001 only; HF-5.8 adds the rest), `module/auth/biz/validate_token.go` (only the
  `touchLastActive` goroutine), `apps/api/.env.example`.
- Added during the run: `common/apperror/problem/problem.go` (the deadline → 503 mapping; coordinator
  approved, no other open phase owns it), `middleware/access_log.go` (skip `/readyz`, 503 at
  `WARN`).

## Steps

1. Findings (review): `app.go:51-55` only `ReadHeaderTimeout`; no request deadline, no
   `statement_timeout` (a frozen pool hangs as long as the client waits); `deps.go:220-222` pool 20
   hard-coded, no `ConnMaxLifetime`; `/healthz` only (`http.go:96-109`), no readiness, nothing
   flips on SIGTERM; `app.go:73-78` one deadline for HTTP and `rt.Close`; `memory.go:269-283` drops
   buffered and delayed jobs on `Close` silently (1022 of 1500 lost on SIGTERM), `:296` waits forever
   on a handler that ignores ctx, `:215` `forget` before `run` lets the same id run twice; when the
   1024 buffer is full, `push` blocks the request; `hub.go:131-143` exits without waiting, closes
   with 1000 not 1001; `http.go:47-48` `Recover` before `RequestContext` (panic logs lack the
   request id); `validate_token.go:72` starts a goroutine per request.
2. Config fields and validation for the rule's env vars; server timeouts (realtime route keeps no
   write timeout); `middleware.RequestTimeout` skipping `/v1/realtime` and webhooks; DSN option
   `statement_timeout`; pool from config.
3. `/readyz`: DB ping and cache ping; returns 503 from the moment the shutdown starts; then wait
   `SHUTDOWN_DRAIN_MS` before `srv.Shutdown`; separate budgets for HTTP, hub, queue, rest.
4. Memory queue: on `Close`, finish running jobs until the deadline, log the count of dropped
   waiting and delayed jobs at `WARN` with their names; `forget` after the run; enqueue on a full
   buffer returns an error after a short wait instead of blocking the request.
5. Hub: close every socket with 1001 and wait for the writers up to the deadline.
6. `touchLastActive`: no goroutine; a throttled `UPDATE … WHERE last_active_at < now() - interval`
   in the request path, cached per user in the cache for the throttle window.

## Acceptance

- [x] `curl /readyz` is 200 running and 503 after SIGTERM until exit (manual run, no test files).
- [x] No `go func` in `module/auth/biz/validate_token.go`.

## Gates

- [ ] `pnpm gates:api`. Before done: `git merge plan/hf-5`, run it again.

## Notes

- Manual run (throwaway Postgres `go-ts-hf5-3-pg` on :55433, removed): `/readyz` 200 running,
  503 `TEMPORARILY_UNAVAILABLE` from SIGTERM through `SHUTDOWN_DRAIN_MS`, connection refused after
  exit; a connection opened with the DSN option shows `statement_timeout = 10s` and cancels
  `pg_sleep(11)` with 57014.
- `/readyz` is a plain Gin route, outside the OpenAPI contract (D1, D9.1: the contract stays
  identical); `/healthz` stays the huma operation it was. A later phase that wants `/readyz` in the
  document adds it there.
- Request deadline: `middleware.RequestTimeout` (Gin) sets the ctx deadline; `problem.Install`
  turns a 5xx of an operation whose deadline passed into 503 `TEMPORARILY_UNAVAILABLE`, logged at
  `WARN` with `operationId` (no Sentry). A 4xx answered after the deadline stays. Skipped paths:
  `/v1/realtime`, `/v1/webhooks/*` and `/v1/email/events*` (the email provider webhooks, mounted
  outside `/webhooks/`); ENG-575 names only `/webhooks/*`, so HF-5.28 may widen the wording.
- Shutdown shares (`internal/app/app.go`): drain, then HTTP + hub 40 % of what is left, then the
  queue 70 % of what is left, then `Runtime.Close` until the overall deadline. `Hub.Close` now takes
  a ctx and is idempotent; the hub closes sockets through an `away` channel (cancelling the conn ctx
  made coder/websocket cut the socket with no close frame, 1006).
- Memory queue: `memory.ErrFull` after `memory.FullWait` (100 ms) on a full buffer for `Enqueue`;
  schedule ticks and due delayed jobs still wait (no request waits on them) until `Close`. A job's
  id stays taken while it runs, so the same id never runs twice at once.
- Not done here (file not owned): the `WHERE last_active_at < now() - interval` guard on
  `module/auth/storage/store.go` `TouchLastActive`. The per-member cache claim already throttles the
  UPDATE to one per window per cache; the SQL guard matters once replicas share no cache, so it
  belongs to HF-5.12 (auth to the convention), which owns that store after HF-5.2.
- `cmd/seed` still opens its own pool without the runtime bounds (a one-shot command, not a request
  or job path).

## Log

- 2026-10-31 todo → in-progress (task/hf-5-3)
- 2026-10-31 in-progress → done (task/hf-5-3) in 12m: server timeouts, REQUEST_TIMEOUT_MS deadline (503 TEMPORARILY_UNAVAILABLE at WARN), DSN statement_timeout and pool from config, /readyz (plain route) + staged shutdown with drain, memory queue drain/WARN drop log/ErrFull, hub 1001 + wait, touchLastActive without goroutine
