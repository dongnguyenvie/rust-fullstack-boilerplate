# apps/api

Heart Flint's Go REST API (OpenAPI 3.1; it replaced a NestJS + GraphQL API in plan HF-2). Gin + huma
v2, GORM on Postgres, goose migrations. Port `7001` (`PORT`), operations under `/v1`, realtime events on the
WebSocket `/v1/realtime`, `/healthz`, the document at `/openapi.json` / `/openapi.yaml`, docs at
`/docs`. Env: `.env.example` (every variable is read by `internal/config`).

## Layout

```
cmd/api/            HTTP server + in-process queue workers (--worker=false or JOBS_WORKERS=off to skip)
cmd/worker/         queue workers only (for a shared queue driver)
cmd/openapi/        prints the OpenAPI YAML, no database or network
cmd/seed/           idempotent seed (legal documents, app config, first admin; -demo-only for demo members)
migrations/         goose SQL, <YYYYMMDDHHMMSS>_<module>_<what>.sql
tools/checkstructure/ the layer and layout check
internal/config/    typed env, the names of apps/api/.env.example
internal/platform/  Deps: the components a module receives
internal/app/       builds Deps, the router, modules.go (the module list), graceful shutdown
internal/enum/      enums mirrored from packages/core (same strings, one file per core enums file)
common/             apperror (+ codes.go, problem/), paging, clock, ids (UUID v7), validate, reqctx
middleware/         recover, request context, access log, CORS, auth guards, permissions, rate limit
component/<x>/      an interface + one sub-package per implementation (cache/memory, queue/memory, ...);
                    realtime/ is the WebSocket hub over pubsub; imageproc/ and storeverify/ are
                    interfaces only for now (no-op adapters in internal/app/noop.go)
module/<name>/      module.go, model/, biz/, storage/, transport/http/, port/ (only if others need it)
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

`pnpm gen api:module <name>` writes steps 1, 2 (a first version) and 5 and the migration of step 6;
`pnpm gen --help` lists the other API targets (`api:operation`, `api:job`, `api:event`,
`api:component`, `api:migration`). By hand:

1. `module/<name>/module.go`, package `<name>`: `New(d platform.Deps) *Module`,
   `Register(api huma.API)` (the `/v1` group), `Jobs(r queue.Registry)`; optionally
   `RegisterGin(r gin.IRouter)` for raw Gin routes (webhooks).
2. `model/` (GORM entities with the table and column names, errors, constants), `biz/` (one file
   per use case, its interfaces declared in that file), `storage/` (GORM implementations),
   `transport/http/` (huma operations: input and output structs, call biz).
3. Each operation: `OperationID` camelCase, one tag (the module; `admin-<module>` for staff
   operations under `/v1/admin/...` whose id starts with `admin`), kebab-case path. A wrong one
   panics when it is registered, so `pnpm --filter api openapi` fails.
   Realtime events: `d.Realtime.SendToUser` / `SendToRoom` with a `realtime.Envelope` `{ type, data }`.
4. Protect it with `Middlewares: huma.Middlewares{d.Guards.MemberAuth(api)}` and
   `Security: middleware.MemberSecurity` (staff: `d.Guards.AdminAuth(api)`,
   `middleware.RequirePermission(api, enum.PermissionKey...)`, `middleware.AdminSecurity`). The auth module
   binds the token validator with `d.Guards.BindMember(...)`, the admin module with `BindAdmin`.
5. Append one line to `internal/app/modules.go`: `<name>.New(d),`.
6. Tables: `pnpm --filter api db:new <module>_<what> sql`, then `db:migrate`. Ids are
   `ids.New()` (UUID v7) and `updated_at` is set by the API: the database has no defaults for them.

## Add a driver

`pnpm gen api:component <name> <driver>` writes the skeleton and the shared driver test; the full
walkthrough is in `docs/api-architecture.md` *Add a Redis driver*. Example, Redis for the cache: write `component/cache/redis` implementing `cache.Cache` with the
same behaviour as `component/cache/memory` (copies, expiry, `Incr` keeps the window, ctx honoured,
`Close`), accept `redis` for `CACHE_DRIVER` in `internal/config`, and pick it in
`memoryDrivers` / `Build` of `internal/app/deps.go`. Modules do not change. The same holds for
`PUBSUB_DRIVER` and `QUEUE_DRIVER` (then run `cmd/worker` beside `cmd/api --worker=false`).

Cross-module calls: the consumer declares the interface it needs in its own `biz`; `internal/app`
wires the provider, or a no-op adapter in `internal/app/noop.go` (with a `// TODO(<task id>)`) while
the provider does not exist; `noop.go` also holds the late bindings of a module built after its
consumer.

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
| `check:structure` | layers (`biz` / `storage` / `transport` / `port`), module layout, directory names | ENG-471, ENG-480 |
| `check:openapi` | on the document `cmd/openapi` builds: camelCase unique `operationId`, one tag, `admin` operations under `/v1/admin` with `admin-<module>` tags and no others there, no inline object body schemas, a problem+json error on every operation, kebab-case path segments | ENG-58, ENG-62, ENG-573 |
| `check:enums` | each `internal/enum` file mirroring a `packages/core` enums file has the same enums and values; every code of `common/apperror/codes.go` is in core `ErrorCode` | ENG-104, ENG-52, ENG-574 |
| `check:user-data` | a table of `migrations/` with a member-reference column is in `module/users/registry.go` (`Table: "<name>"`), and every listed table exists; warns and passes while the registry is absent | ENG-129 |
| `check:migrations` | `<YYYYMMDDHHMMSS>_<module>_<what>.sql`, `Up` and `Down` markers, unique timestamps, baseline first, no change to a migration already on `origin/master` | ENG-400, ENG-550 |
