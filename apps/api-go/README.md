# apps/api-go

Go REST API (OpenAPI 3.1) that replaces the NestJS `apps/api` (plan HF-2; HF-3 renames it to
`apps/api`). Gin + huma v2, GORM on Postgres, goose migrations. Port `7001` (`PORT`), operations
under `/v1`, `/healthz`, the document at `/openapi.json` / `/openapi.yaml`, docs at `/docs`.

## Layout

```
cmd/api/            HTTP server + in-process queue workers (--worker=false or JOBS_WORKERS=off to skip)
cmd/worker/         queue workers only (for a shared queue driver)
cmd/openapi/        prints the OpenAPI YAML, no database or network
migrations/         goose SQL, <YYYYMMDDHHMMSS>_<module>_<what>.sql
tools/checkstructure/ the layer and layout check
internal/config/    typed env, the names of apps/api/.env.example
internal/platform/  Deps: the components a module receives
internal/app/       builds Deps, the router, modules.go (the module list), graceful shutdown
internal/enum/      enums mirrored from packages/core (same strings)
common/             apperror (+ codes.go, problem/), paging, clock, ids (UUID v7), validate, reqctx
middleware/         recover, request context, access log, CORS, auth guards, permissions, rate limit
component/<x>/      an interface + one sub-package per implementation (cache/memory, queue/memory, ...)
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

1. `module/<name>/module.go`, package `<name>`: `New(d platform.Deps) *Module`,
   `Register(api huma.API)` (the `/v1` group), `Jobs(r queue.Registry)`; optionally
   `RegisterGin(r gin.IRouter)` for raw Gin routes (webhooks).
2. `model/` (GORM entities with the table and column names, errors, constants), `biz/` (one file
   per use case, its interfaces declared in that file), `storage/` (GORM implementations),
   `transport/http/` (huma operations: input and output structs, call biz).
3. Each operation: `OperationID` camelCase, one tag (the module; `admin-<module>` for staff
   operations under `/v1/admin/...` whose id starts with `admin`), kebab-case path. A wrong one
   panics when it is registered, so `pnpm --filter api-go openapi` fails.
4. Protect it with `Middlewares: huma.Middlewares{d.Guards.MemberAuth(api)}` and
   `Security: middleware.MemberSecurity` (staff: `d.Guards.AdminAuth(api)`,
   `middleware.RequirePermission(api, enum.Perm...)`, `middleware.AdminSecurity`). The auth module
   binds the token validator with `d.Guards.BindMember(...)`, the admin module with `BindAdmin`.
5. Append one line to `internal/app/modules.go`: `<name>.New(d),`.
6. Tables: `pnpm --filter api-go db:new <module>_<what> sql`, then `db:migrate`. Ids are
   `ids.New()` (UUID v7) and `updated_at` is set by the API: the database has no defaults for them.

## Add a driver

Example, Redis for the cache: write `component/cache/redis` implementing `cache.Cache` with the
same behaviour as `component/cache/memory` (copies, expiry, `Incr` keeps the window, ctx honoured,
`Close`), accept `redis` for `CACHE_DRIVER` in `internal/config`, and pick it in
`memoryDrivers` / `Build` of `internal/app/deps.go`. Modules do not change. The same holds for
`PUBSUB_DRIVER` and `QUEUE_DRIVER` (then run `cmd/worker` beside `cmd/api --worker=false`).

## Commands

```sh
pnpm --filter api-go dev               # go run ./cmd/api
pnpm --filter api-go openapi           # writes openapi.yaml (generated, gitignored)
pnpm --filter api-go db:migrate        # goose up on $DATABASE_URL (a plain URL: no Prisma ?schema=)
pnpm --filter api-go db:new <name> sql # new migration file
```

Gates of every API phase (from the repo root):

```sh
pnpm --filter api-go format:check
pnpm --filter api-go lint
pnpm --filter api-go typecheck
pnpm --filter api-go check:structure
pnpm lint:names
```

`pnpm --filter api-go format` rewrites the Go files (gofmt, goimports).
