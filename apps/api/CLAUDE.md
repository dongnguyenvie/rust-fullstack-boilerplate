# apps/api

Go REST API: Gin + huma v2 (OpenAPI 3.1), GORM + Postgres, goose migrations, port 7001. Commands and
the layout in short: `README.md`. Layers, transactions, components, Redis drivers and deploy modes,
operations, errors, pages, realtime, jobs and events, runtime, migrations, with a worked example on
the `matches` module:
`docs/api-architecture.md`. The rules: `apps/specs/specs/boilerplate/engineering.md` (*API
structure*, *API module conventions*, *REST contract and pagination*, *API errors*, *Database
schema*, *Migrations and seed*, *API tests*).

## Rules that matter most

1. Layers (`pnpm --filter api check:structure`, ENG-470, ENG-471, ENG-480): `biz` never imports
   gin, huma, gorm or `transport`; `storage` and `transport` never import each other; another module
   only through `module/<other>/port` (ENG-475); `component/*`, `common/*`, `middleware/` and
   `internal/{config,platform,enum}` never import `module/*`.
2. A consumer declares the interface it needs in its own `biz` file (ENG-473); `internal/app`
   hands it the provider's port: `modules.go` builds providers before consumers, and an adapter
   that only maps types lives in `adapters_<consumer>.go` (no rule logic in `internal/app`; a rule
   goes in the provider's `<consumer>_reads.go` or the consumer's `biz`). Where two modules need
   each other, the one built first takes a `<consumer>Late` holder that `modules.go` fills once the
   provider is built, its field comment naming the cycle. A provider that is not merged yet is a
   no-op in its `adapters_<consumer>.go` with a `// TODO(<task id>)` (ENG-570). A module reads
   another module's data only through its port, never its tables (ENG-567); `check:structure` fails
   on any cross-module table read, with no allowlist (ENG-480).
   Transactions: `common/dbtx` only, `store.InTx(ctx, func(ctx) error)` and every query from
   `dbtx.Conn(ctx, s.db)`; work after commit in `dbtx.AfterCommit` (ENG-489, enforced).
3. `internal/app/modules.go` is the one module list; `pnpm gen api:module <name>` appends the line
   (a `New(d, provide("<name>", <name>.Providers{…}))`, its Providers checked at boot, ENG-571).
4. Operations (`pnpm --filter api check:openapi`, ENG-58..66, ENG-573): camelCase `operationId`,
   one tag (the module), kebab-case paths under `/v1`; staff operations start with `admin`, live
   under `/v1/admin/` with an `admin-<module>` tag (checked at registration). Wire structs are named
   in `transport/http`, never the GORM entity (ENG-59, ENG-352); a response wraps its result in a
   named field (ENG-60); a page takes `first` / `after` and returns `{ data, pageInfo }` (ENG-61).
5. Errors (ENG-51, ENG-52): `apperror.New(status, code, message)` with a code of
   `common/apperror/codes.go`, the strings of `packages/core` `ErrorCode`; values the client copy
   needs go in `.WithExtra(key, value)`. Responses are `application/problem+json` with `code`;
   `message` is for the log only.
6. Enums a client needs live in `packages/core`; `internal/enum` mirrors them with the same strings
   (`pnpm gen core:enum`, `check:enums`, ENG-104, ENG-574).
7. Schema changes are new goose files in `migrations/` (`pnpm gen api:migration <module> <what>` or
   `pnpm --filter api db:new <module>_<what> sql`); never edit an applied one (ENG-400, ENG-550).
   Tables and columns snake_case, no Postgres enums, no cross-module foreign keys (ENG-120..129);
   a table with a member id goes in `module/users/registry.go` (`check:user-data`).
8. Jobs and events (ENG-91, ENG-102, ENG-474, ENG-483..486): job names `<module>.<job-kebab>` and
   payloads in the owner's `model/jobs.go`, handlers and schedules registered in `Module.Jobs`,
   topics `<module>.<pastTenseCamel>` declared by the owner and published with
   `d.Events.Publish(ctx, topic, payload)` (the Postgres outbox, inside the transaction), heard with
   `events.Listen` in `Jobs`; listeners are idempotent, at least once, in no promised order. `pubsub`
   carries realtime only. Never a goroutine started by a request.
9. Env vars go through `internal/config` and `.env.example` (ENG-73, ENG-405). `DEPLOY_MODE=single`
   (default, memory drivers allowed, one process) or `cluster` (Redis drivers, `cmd/api
   --worker=false` + `cmd/worker`, ENG-488). `APP_ENV=production` refuses unsafe config (ENG-576).
10. Libraries at their latest stable version, exact in `go.mod` (ENG-534).
11. Mail templates are exported from `packages/email` to `component/mailer/templates/gen`
    (`pnpm generate`); a fresh worktree sends no mail until it ran.

## How to work here

- **A module**: `pnpm gen api:module <name>`; fill `model/`, `biz/`, `storage/`,
  `transport/http/`; wire consumers in `internal/app/modules.go`. Read `module/matches` first.
- **An operation**: `pnpm gen api:operation <module> <fooBar> [--mutation] [--paged] [--no-input]
  [--admin --permission <KEY>]`. It inserts at the markers `// gen:store` (`biz/deps.go`),
  `// gen:operations` (`transport/http/routes.go`) and `// gen:jobs` (`module.go`); a module
  without them is not on the convention and the generator stops.
- **A job / event**: `pnpm gen api:job <module> <job-name> [--cron "..."]`,
  `pnpm gen api:event <module> <pastTenseCamel> [--listen <module>]`.
- **A driver**: `pnpm gen api:component <name> <driver>`, then config and
  `internal/app/drivers.go`; modules do not change. Redis exists for cache, pub/sub and queue;
  walkthrough in `docs/api-architecture.md` *Redis drivers and deploy modes* and *Add a driver for
  a component*.
- **After the API changed**: `pnpm --filter api openapi`, then `pnpm generate` regenerates both
  Orval outputs; the apps' `pnpm check:api:web` / `check:api:mobile` fail on a tag nothing uses.

## Gates

```sh
pnpm check:go          # the eight below, in order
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

`pnpm --filter api format` rewrites the Go files. Tests (`pnpm --filter api test`, `test:http`) run
in test tickets only (ENG-441).
