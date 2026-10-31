# apps/api

Boilerplate's Go REST API (OpenAPI 3.1; it replaced a NestJS + GraphQL API in plan BP-2). Gin + huma
v2, GORM on Postgres, goose migrations. Port `7001` (`PORT`), operations under `/v1`, realtime events on the
WebSocket `/v1/realtime`, `/healthz` (liveness), `/readyz` (readiness), the document at `/openapi.json` /
`/openapi.yaml`, docs at `/docs` (in production only with `PUBLIC_API_DOCS=true`). Env: `.env.example` (every variable is read by `internal/config`).

## Layout

```
cmd/api/            HTTP server + in-process queue workers, events relay and schedules (--worker=false
                    or JOBS_WORKERS=off to skip them: DEPLOY_MODE=cluster)
cmd/worker/         workers, events relay and schedules, no HTTP (DEPLOY_MODE=cluster, QUEUE_DRIVER=redis)
cmd/openapi/        prints the OpenAPI YAML, no database or network
cmd/seed/           idempotent seed (legal documents, app config, first admin; -demo-only for demo members)
migrations/         goose SQL, <YYYYMMDDHHMMSS>_<module>_<what>.sql
tools/checkstructure/ the layer and layout check
internal/config/    typed env, the names of apps/api/.env.example
internal/platform/  Deps: the components a module receives
internal/app/       builds Deps and drivers, the router, modules.go (the module list), adapters_<consumer>.go,
                    graceful shutdown
internal/enum/      enums mirrored from packages/core (same strings, one file per core enums file)
common/             apperror (+ codes.go, problem/), paging, clock, ids (UUID v7), validate, reqctx
middleware/         recover, request context, access log, CORS, auth guards, permissions, rate limit
component/<x>/      an interface + one sub-package per implementation (cache/{memory,redis},
                    queue/{memory,redis}, events/{postgres,memory}, ...); realtime/ is the WebSocket hub
                    over pubsub
module/<name>/      module.go, model/, biz/, storage/, transport/http/, port/ (only if others need it);
                    the shape `pnpm gen api:module` writes and `module/matches` shows (ENG-350)
```

Layers (`check:structure`): `biz` never imports gin, huma, gorm or `transport`; `storage` never
imports `transport` and `transport` never imports `storage`; another module only through
`module/<other>/port`; `component/*` never imports `module/*`. Directories are lowercase without
`-` or `_`, files snake_case (`pnpm lint:names`).

Errors are `apperror.New(status, code, message)` with a code of `common/apperror/codes.go` (the
strings of `packages/core` `ErrorCode`); every error response is `application/problem+json` with
`code` and `requestId`. Unexpected errors are logged and returned as `INTERNAL`. Pages are
`paging.Page[T]` (`{ data, pageInfo }`), input `first` + `after`.

## Add a module

`pnpm gen api:module <name>` writes the module in the convention (ENG-350, ENG-512): `module.go`
(`Providers`, `New(d, Providers)`, `Register`, `Jobs`), `model/`, `biz/` (`deps.go` + one file per
use case), `storage/` (`store.go` + one file per table), `transport/http/` (`routes.go`, `schemas.go`,
one file per operation), its first migration, a `None` registry entry and the line in
`internal/app/modules.go`. Then `pnpm gen api:operation|api:job|api:event|api:migration`
(`pnpm gen --help`). By hand, copy `module/matches`:

1. A consumer declares the interface it needs in the use case's file and the module names it as a
   `Providers` field; `internal/app/modules.go` fills it with `provide("<name>", <name>.Providers{…})`
   and an adapter from `adapters_<consumer>.go` (no `Option` funcs).
2. Each operation: `OperationID` camelCase, one tag (the module; `admin-<module>` for staff
   operations under `/v1/admin/...` whose id starts with `admin`), kebab-case path. A wrong one
   panics when it is registered, so `pnpm --filter api openapi` fails. Wire structs are named in
   `transport/http`, handlers use `common/httpx` (`Output[T]`, `Wrap`, `MemberID`).
   Realtime events: `d.Realtime.SendToUser` / `SendToRoom` with a `realtime.Envelope` `{ type, data }`.
3. Protect it with `Middlewares: huma.Middlewares{d.Guards.MemberAuth(api)}` and
   `Security: middleware.MemberSecurity` (staff: `d.Guards.AdminAuth(api)`,
   `middleware.RequirePermission(api, enum.PermissionKey...)`, `middleware.AdminSecurity`). The auth module
   binds the token validator with `d.Guards.BindMember(...)`, the admin module with `BindAdmin`.
4. Tables: `pnpm gen api:migration <module> <what>` (or `pnpm --filter api db:new <module>_<what>
   sql`), then `db:migrate`. Ids are `ids.New()` (UUID v7) and `updated_at` is set by the API: the
   database has no defaults for them. Queries start from `dbtx.Conn(ctx, s.db)` (ENG-489).

## Add a driver

`pnpm gen api:component <name> <driver>` writes the skeleton and the shared driver test; the
walkthrough is in `docs/api-architecture.md` *Add a driver for a component*. Redis exists for
`cache`, `pubsub` and `queue`: accept the driver in `internal/config`, pick it in
`internal/app/drivers.go`, and the modules do not change.

Cross-module calls: the consumer declares the interface it needs in its own `biz`; `internal/app`
wires the provider's port through `adapters_<consumer>.go` (a `<consumer>Late` holder when two
modules need each other, a no-op with a `// TODO(<task id>)` only while the provider is not merged).

## Deploy modes and Redis

`DEPLOY_MODE=single` (default): one `cmd/api` serves HTTP and runs workers, relay and schedules;
the memory drivers work with no Redis. `DEPLOY_MODE=cluster`: set `REDIS_URL` (and `REDIS_KEY_PREFIX`),
`CACHE_DRIVER=redis`, `PUBSUB_DRIVER=redis`, `QUEUE_DRIVER=redis`, and run any number of
`cmd/api --worker=false` beside one or more `cmd/worker`:

```sh
docker compose -f docker-compose.dev.yml up -d          # Postgres, Redis, Mailpit
go run ./cmd/api --worker=false                         # HTTP only, enqueues on Redis
go run ./cmd/worker                                     # workers, events relay, schedules
```

Both processes read the same `.env` (the same JWT pair: with both JWT vars empty each process makes
its own throwaway pair outside production and could not read the other's tokens). Boot refuses
`cluster` without the three Redis drivers, and `--worker=false` with `QUEUE_DRIVER=memory`.
`docker-compose.full-dev-deploy.yaml` is the same topology with `--scale`. Details:
`docs/api-architecture.md` *Redis drivers and deploy modes*; rules ENG-488, ENG-576.

## Commands

```sh
pnpm --filter api dev               # go run ./cmd/api
pnpm --filter api openapi           # writes openapi.yaml (generated, gitignored)
pnpm --filter api db:migrate        # goose up on $DATABASE_URL
pnpm --filter api db:new <name> sql # new migration file
```

Gates of every API phase (from the repo root):

```sh
pnpm --filter api format:check
pnpm --filter api lint
pnpm --filter api typecheck
pnpm --filter api check:structure
pnpm --filter api check:openapi
pnpm --filter api check:enums
pnpm --filter api check:user-data
pnpm --filter api check:migrations
pnpm lint:names
```

`pnpm --filter api format` rewrites the Go files (gofmt, goimports).

## Checks

Go programs in `tools/<name>/` (shared helpers in `tools/internal/`); each prints its findings and
exits 1 on any.

| Command | Enforces | Rule |
|---|---|---|
| `check:structure` | layers (`biz` / `storage` / `transport` / `port`), module layout, directory names, the transaction carrier (`dbtx`), table ownership (no allowlist) | ENG-471, ENG-480, ENG-489, ENG-567 |
| `check:openapi` | on the document `cmd/openapi` builds: camelCase unique `operationId`, one tag, `admin` operations under `/v1/admin` with `admin-<module>` tags and no others there, no inline object body schemas, a problem+json error on every operation, kebab-case path segments | ENG-58, ENG-62, ENG-573 |
| `check:enums` | each `internal/enum` file mirroring a `packages/core` enums file has the same enums and values; every code of `common/apperror/codes.go` is in core `ErrorCode` | ENG-104, ENG-52, ENG-574 |
| `check:user-data` | a table of `migrations/` with a member-reference column is in `module/users/registry.go` (`Table: "<name>"`), and every listed table exists; warns and passes while the registry is absent | ENG-129 |
| `check:migrations` | `<YYYYMMDDHHMMSS>_<module>_<what>.sql`, `Up` and `Down` markers, unique timestamps, baseline first, no change to a migration already on `origin/master` | ENG-400, ENG-550 |
