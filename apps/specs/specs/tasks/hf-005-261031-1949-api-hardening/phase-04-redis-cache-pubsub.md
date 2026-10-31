---
title: "HF-5.4 API: Redis drivers for cache and pub/sub"
id: HF-5.4
kind: phase
plan: HF-5
status: done
area: api
model: sonnet
brainstorm: no
priority: P0
owner: task/hf-5-4
branch: plan/hf-5
blocked_by: [HF-5.1]
specs: [ENG-36, ENG-37, ENG-81, ENG-91, ENG-102, ENG-103, ENG-350, ENG-352, ENG-355, ENG-471, ENG-474, ENG-480, ENG-484, ENG-486, ENG-488, ENG-510, ENG-517, ENG-567, ENG-569, ENG-571]
created: 2026-10-31
updated: "2026-10-31"
order: 4
started: "2026-10-31"
finished: "2026-10-31"
minutes: 4
---

# HF-5.4 API: Redis drivers for cache and pub/sub

Plan: [HF-5](./plan)

## Goal

`CACHE_DRIVER=redis` and `PUBSUB_DRIVER=redis` work, pass the same contract suites as memory, and
are picked by config.

## Spec

ENG-569, D3, D4.

## Files owned

- Create (from `pnpm gen api:component cache redis` and `pnpm gen api:component pubsub redis`;
  fix the generator in `scripts/gen/targets/api.mjs` only if its output is wrong for an existing
  component, and say so in *Notes*): `component/cache/redis/`, `component/pubsub/redis/`,
  `internal/config/redis.go`, `internal/app/drivers.go`.
- Modify: `internal/config/config.go` (one call from `validate()` and the driver loop at
  `config.go:267-275` accepting `redis`), `internal/app/deps.go` (one call into `drivers.go`),
  `internal/testutil/contract/*` (run the suites against Redis when `REDIS_URL` is set),
  `docker-compose.dev.yml` comment (Redis is now read), `apps/api/.env.example`, `go.mod`,
  `go.sum`.

## Steps

1. go-redis v9 at its latest stable version, exact.
2. Cache: `Get`/`Set`/`Delete`/`Incr` (Incr keeps expiry: `INCR` + `EXPIRE NX` in a pipeline or a
   Lua script), key prefix `REDIS_KEY_PREFIX` (default `hf:`), copies, ctx honoured, `Close`.
3. Pub/sub: `Publish` = `PUBLISH`, `Subscribe` = one `PSUBSCRIBE`-free subscription per topic,
   buffer and drop policy the same as memory (at most once), close on ctx.
4. Config: `REDIS_URL` required when any driver is `redis` (ENG-74).

## Acceptance

- [ ] With `REDIS_URL` pointing at a throwaway Redis, `go test ./internal/testutil/contract/...
      ./component/...` passes for both drivers (run once by hand to check, no new test files
      beyond the contract hookup; the test phase owns coverage).

## Gates

- [ ] `pnpm gates:api`. Before done: `git merge plan/hf-5`, run it again.

## Notes

- `pnpm gen api:component` was not used: its output (a `Ping` driver and a `<name>test` suite) is wrong for existing components whose interface and suite (`internal/testutil/contract`) already exist; the generator is unchanged. Drivers written by hand to the same layout.
- `Redis` config moved from `config.go` to `internal/config/redis.go`: `REDIS_URL` replaces `REDIS_HOST/PORT/PASSWORD/DB`; `REDIS_KEY_PREFIX` defaults to `hf:`; `REDIS_QUEUE_DB` kept for HF-5.5. HF-5.5 should extend `config.validate` (queue `redis` still refused) and `buildDrivers` in `internal/app/drivers.go`.
- Contract hookup: `contract.RedisURL(t)` / `RedisPrefix()` (unique key prefix per instance); the driver tests skip without `REDIS_URL`. Verified by hand against a throwaway redis:7 (`go test -race` of both drivers, 28 subtests passed; container removed).
- Specs not edited (HF-5.1 owns engineering.md); ENG-569 may want `REDIS_URL` named.

## Log

- 2026-10-31 todo → in-progress (task/hf-5-4)
- 2026-10-31 in-progress → done (task/hf-5-4) in 4m: Redis cache and pub/sub drivers, REDIS_URL config, buildDrivers, contract hookup; verified on throwaway Redis
