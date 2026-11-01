# API architecture

How `apps/api` (Go: Gin, huma v2 on OpenAPI 3.1, GORM on Postgres, goose migrations) is laid out and
what may import what. The rules with IDs live in `apps/specs/specs/boilerplate/engineering.md`
*API structure* (ENG-470..489, ENG-567..571), *API module conventions* (ENG-350..356), *REST contract and
pagination* (ENG-58..66, ENG-572, ENG-573), *API errors* (ENG-51..57), *API runtime conventions*
(ENG-89..104, ENG-575, ENG-576), *Database schema* (ENG-120..130), *Migrations and seed* (ENG-400..405), *API tests*
(ENG-440..457) and *Generators* (ENG-510..517); this page is the map and the reasons. Day-to-day
commands are in `apps/api/README.md`.

## Layout

```
apps/api/
  cmd/
    api/                    HTTP server and, in DEPLOY_MODE=single, the queue workers in the same process (ENG-488)
    worker/                 queue workers, events relay and schedules, no HTTP (DEPLOY_MODE=cluster)
    openapi/                prints the OpenAPI YAML: no database, no network
    seed/                   idempotent seed, sample members behind -demo-only (ENG-403, ENG-404)
  internal/
    config/                 the one place that reads env vars: typed structs, the names of .env.example (ENG-73)
    platform/               Deps: the components a module receives, passed explicitly (ENG-571)
    app/                    the wiring: Deps from config (deps.go, drivers.go), the module list
                            (modules.go), the cross-module adapters (adapters_<consumer>.go), the
                            boot check of every Providers (providers.go), the events relay (events.go),
                            the router (http.go), shutdown (app.go)
    enum/                   Go mirrors of the enums of packages/core, same strings (ENG-104, ENG-574)
    testutil/               booting the app for HTTP tests, clients, builders, fakes (ENG-440, ENG-565)
  common/                   apperror (+ codes.go), paging, clock, ids (UUID v7), validate, reqctx, dbtx, httpx
  middleware/               recover, request context, access log, CORS, auth guards, permissions, rate limit
  component/<x>/            infrastructure behind an interface, one sub-package per driver (ENG-569)
  module/<m>/               one domain module (ENG-350):
    module.go               Providers, New(platform.Deps, Providers), Register(huma.API), Jobs(queue.Registry)
    model/                  one file per entity, errors.go, events.go, jobs.go, constants.go
    biz/                    deps.go (Deps, Store) and one use case per file, each declaring the
                            interfaces it needs (ENG-473, ENG-481)
    storage/                store.go (Store, New, InTx) and one file per table or interface
    transport/http/         routes.go, schemas.go (wire structs several operations share), one file
                            per operation with its wire structs and mapper (ENG-352, ENG-355)
    port/                   only if other modules use it: adapters, DTOs, topics re-exported
  migrations/               goose SQL: <YYYYMMDDHHMMSS>_<module>_<what>.sql (ENG-400)
  tools/<check>/            the Go programs behind the `check:*` scripts
  scripts/test-stack.sh     the throwaway Postgres / MinIO / Mailpit stack of the HTTP tests (memory drivers, no Redis)
  openapi.yaml              written by `pnpm --filter api openapi`, gitignored; the input of both Orval configs
```

Packages are lowercase without separators, files snake_case (`pnpm lint:names`, ENG-351). The Go
module is `api`: imports are full paths (`api/common/apperror`), another module only as
`api/module/<other>/port` (ENG-354, ENG-475).

Read `module/chats` (the reference: a consumer of several modules, a job lane, realtime events, a port; `pnpm gen api:module` writes its shape, ENG-350, ENG-512)
and `module/appconfig` or `module/support` (small) before writing a module.

## Layers

```
cmd/*, tools/*, internal/app       may import everything
        ↑
module/<m>/transport → biz ← storage    (transport and storage never import each other)
        ↑
module/<m>/model, port
        ↑
component/*, common/*, middleware, internal/{config,platform,enum}   never import module/* (ENG-470)
```

`pnpm --filter api check:structure` (ENG-480) fails on:

- `biz` importing gin, huma, gorm or `transport`; `storage` importing `transport`, or `transport`
  importing `storage` (ENG-471);
- a module importing another module's package other than `port` (ENG-475);
- `component/*`, `common/*`, `middleware` or `internal/{config,platform,enum}` importing `module/*`
  (ENG-470);
- a transaction outside its carrier, a table a module does not own (no allowlist), a wrong module
  layout or directory name (see *Transactions* and ENG-480).

There is no module-layer table to maintain: the Go compiler refuses an import cycle (ENG-472), so
the graph is acyclic by construction, and the question for a new edge is only who declares the
interface.

### Consumer-declared interfaces and the wiring

A use case declares, in its own file, the interfaces it needs: its storage (`<UseCase>Store`,
embedded in `biz.Store`), a component it uses narrowly, and what it asks of another module
(ENG-473). The module names each provider interface once, as a field of `Providers` in `module.go`:

```go
// module/chats/module.go
type Providers struct {
    Files  biz.Files   // files
    Blocks biz.Blocks  // safety
    // ... one field per provider interface, a comment naming who answers
}
func New(d platform.Deps, p Providers) *Module   // New(d) when it needs no other module
// internal/app/modules.go
ch := chats.New(d, provide("chats", chats.Providers{Files: fl.Port(), Blocks: sf.Port(), …}))
```

There is no `Option` func and no positional provider (ENG-571). `provide` (`internal/app/providers.go`)
checks every field of the `Providers` at boot and stops the boot, and `cmd/openapi`, naming the
module and the nil field. Go interfaces are satisfied without an `implements`, so an adapter that
does not fit is a compile error in `internal/app`. The cases:

- **Order.** `modules.go` builds providers before consumers. Where two modules need each other, the
  one built first takes a `<consumer>Late` holder (`adapters_<consumer>.go`, its field comment
  naming the cycle) that a line of `modules.go` fills once the provider is built.
- **An adapter** that only maps types between a provider's DTOs and the consumer's interface lives
  in `internal/app/adapters_<consumer>.go`; a rule goes in the provider's `<consumer>_reads.go`
  (module root, `port/`, `biz/` and `storage/`) or in the consumer's `biz`, never in `internal/app`.
  A provider not merged yet is a no-op adapter that answers the neutral value, with a
  `// TODO(<task id>)` (ENG-570); none is left today.
- **Reading another module's data** goes through an interface the consumer declares and the owner
  answers from its own tables, in batch, never a query on its tables (ENG-567). `check:structure`
  fails on a table a module does not own, with no allowlist (ENG-480). `chats` reads member names
  through `Members`, `safety` reads conversations through `Conversations`.
- **Reacting to another module's event**: subscribe to the topic the owner's `port` re-exports with
  `events.Listen`, in your own `Jobs` (see *Domain events*; ENG-474, ENG-91).

### Transactions

`common/dbtx` is the only transaction carrier (ENG-489): an open transaction rides in `ctx`.

- A use case that needs one calls `store.InTx(ctx, func(ctx context.Context) error)`, which is
  `dbtx.Run`; inside an open transaction it opens a savepoint instead.
- Every storage query starts from `dbtx.Conn(ctx, s.db)`: inside the callback it uses the
  transaction's connection, outside it the pool. A store that goes to `s.db` directly while a
  transaction is open asks the pool for a second connection, which is how a burst of messages froze
  the pool.
- A call to another module inside the callback passes that `ctx`, so its storage, the audit writer
  and `events.Publish` join the transaction. There is no other carrier: no tx-bound copy of a store
  (`Tx(fn func(Store))`), no `WithTx` / `TxFrom` on a port.
- Work that must follow the commit and is not a domain event (a realtime announce, a provider call)
  is `dbtx.AfterCommit(ctx, fn)`: it runs once after the commit on `context.WithoutCancel(ctx)`, so
  a client that leaves does not cancel it; a rollback drops it. A one-row read that answers `nil`
  is `dbtx.First[T]`.
- `check:structure` fails on `.WithContext(` or `.Transaction(` called on a `*gorm.DB` field in
  `module/*/storage` (ENG-480).

## Components and drivers

A component is infrastructure behind an interface: `component/<x>/<x>.go` holds the interface and
the shared pieces, each implementation is a sub-package (`cache/memory`, `cache/redis`), picked in
`internal/app/drivers.go` from an env var (`CACHE_DRIVER`, `PUBSUB_DRIVER`, `QUEUE_DRIVER`;
ENG-569). Modules receive the interface through `platform.Deps` and never learn the driver. Rate
limiting runs on the cache, the realtime hub on pub/sub.

The components: `audit`, `cache`, `crypto`, `events`, `hasher`, `imageproc`,
`mailer`, `observability`, `pubsub`, `push`, `queue`, `ratelimit`, `realtime`, `sms`,
`storeverify`, `tokenprovider`, `uploadprovider`. `cache`, `pubsub` and `queue` have a `memory`
and a `redis` driver; `events` has `postgres` (the outbox) and `memory` (tests); a few more have
several implementations (`mailer/smtp` and `mailer/log`, `sms/{twilio,stub,email}`).

### Redis drivers and deploy modes

`memory` is per process, which is why a local API needs no Redis and the HTTP tests need none
either. A deployment of more than one process uses Redis (ENG-488, ENG-569). `DEPLOY_MODE`:

| | `single` (default) | `cluster` |
|---|---|---|
| Processes | one `cmd/api`: HTTP, workers, events relay, schedules | any number of `cmd/api --worker=false` (HTTP, enqueue only) and `cmd/worker` (workers, relay, schedules, no HTTP) |
| Drivers | `memory` or `redis`; `APP_ENV=production` logs one warning to keep one replica | `CACHE_DRIVER`, `PUBSUB_DRIVER` and `QUEUE_DRIVER` must be `redis`, `REDIS_URL` set, or boot refuses |

`--worker=false` (or `JOBS_WORKERS=off`) with `QUEUE_DRIVER=memory` refuses to boot in either mode:
nothing would run the jobs. Both roles read the same config, so a job runs with what the request
had; both shut down in the steps of ENG-575.

What the drivers do (`internal/config/redis.go`, `internal/app/drivers.go`):

- **Config**: `REDIS_URL` (user, password and database in one URL, `rediss://` for TLS) and
  `REDIS_KEY_PREFIX` (default `app:`, on every key, channel and the queue name); nothing else.
- **cache** (go-redis): `Incr` keeps the expiry of an existing key (the rate limiter's fixed window).
- **pubsub** (go-redis): realtime fan-out and the close requests of ENG-37 reach every replica.
- **queue** (asynq): options `Concurrency` 4, `PollInterval` 1 s, shutdown wait =
  `SHUTDOWN_TIMEOUT_MS`; one asynq queue named `<REDIS_KEY_PREFIX>jobs`. Delays and retries are
  whole seconds. Every worker keeps the cron of every schedule (`CRON_TZ=UTC` unless the spec names a
  zone) and claims each tick with `SET NX <prefix>queue:schedule:<id>:<tickUnix>`, so a tick fires
  once across processes (ENG-103); an `@every` schedule is refused on Redis. A job id that names a
  finished or dead job is reusable (ENG-484). A job cut off at the shutdown deadline is retried
  without spending an attempt.

A local run on Redis: `docker compose -f docker-compose.dev.yml up -d`, then in `apps/api/.env`
`CACHE_DRIVER=redis`, `PUBSUB_DRIVER=redis`, `QUEUE_DRIVER=redis`, `DEPLOY_MODE=cluster`, and run
`go run ./cmd/api --worker=false` beside `go run ./cmd/worker`. The deploy example is
`docker-compose.full-dev-deploy.yaml` (`api` with `--worker=false`, `worker`, `redis`; scale either
with `--scale`). A job name, its payload and its schedule id outlive a deploy (they are stored), so
a rename ships as a new job beside the old one (ENG-102, ENG-483).

### Add a driver for a component

Nothing outside `component/<x>` and `internal/{config,app}` changes; the modules are not touched.

1. `pnpm gen api:component <name> <driver>` adds `component/<name>/<driver>/` and, for a new
   component, the interface and a shared suite; an existing component gets only the driver
   (`--dry` prints the plan). Every driver passes the same suite, `internal/testutil/contract`
   (`cache.go`, `pubsub.go`, `queue.go`, `events.go`); the Redis ones run when `REDIS_URL` is set and
   skip otherwise.
2. Implement the interface with the behaviour of `memory` (copies, expiry, ctx honoured, `Close`).
3. Config: accept the driver for its `*_DRIVER` var in `internal/config`, with its refusals; keep
   `apps/api/.env.example` in step (ENG-74, ENG-405).
4. Pick it in `internal/app/drivers.go`, registering `Close` with the runtime. `Offline` (the
   OpenAPI dump) stays on memory drivers: it must not dial anything.
5. For a real Redis run the suites against a throwaway container with `REDIS_URL` set; the HTTP
   tests and `scripts/test-stack.sh` keep `memory` (ENG-442, ENG-452). Gates: `pnpm check:go`. A component never imports `module/*`
   (ENG-470).

## Operations

A module registers its operations in `transport/http`, one file per operation named after its
`operationId` in snake_case (ENG-355). Rules the contract gate checks (`pnpm --filter api
check:openapi`, `tools/checkopenapi`; ENG-58, ENG-62, ENG-573):

- `operationId` is camelCase verb-noun, unique; exactly one tag, the module folder name; staff
  operations start with `admin`, live under `/v1/admin/...` and carry `admin-<module>`;
- paths are kebab-case under `/v1`; no inline object body schemas (wire structs are named, in
  `transport/http`, never the GORM entity: ENG-59, ENG-352); a problem+json error on every
  operation;
- a response wraps its result in named fields (`{ match }`, `{ ok }`, ENG-60); a paged operation
  takes `first` and `after` and returns `{ data, pageInfo }` (ENG-61).

Registering with a wrong id, tag or path panics at startup, so `pnpm --filter api openapi` fails
before the gate does. Guards are middlewares of the operation: `d.Guards.MemberAuth(api)` with
`middleware.MemberSecurity`, or `d.Guards.AdminAuth(api)`, `middleware.RequirePermission(api,
enum.PermissionKey…)` and `middleware.AdminSecurity` for staff (ENG-477). The auth module binds
the member token check (`d.Guards.BindMember`), the admin module the staff one (`BindAdmin`).

### Errors

Every client-visible refusal is an `apperror.New(status, code, message)` with a code of
`common/apperror/codes.go`, the same strings as `ErrorCode` in `packages/core` (`pnpm --filter api
check:enums`, ENG-52, ENG-574). The response is `application/problem+json`:
`{ status, code, title: code, ... }`; `message` goes to the log, never to the client, which turns
`code` into EN / VI copy (ENG-51). Values the copy needs travel as extra members:
`apperror.New(...).WithExtra("max", 5)`; field failures as `.WithDetails(apperror.FieldError{...})`
(a request the schema refuses is 422 `INVALID_REQUEST` with the failing fields). An unexpected
error is logged with the request id and answered 500 `INTERNAL`; wrap a cause with `.Wrap(err)` to
keep it in the log. A module declares its errors in `model/errors.go`; a new code is
`<MODULE>_<REASON>` added to `ErrorCode` in `packages/core` and to `codes.go` in the same commit.

### Pages

`common/paging`: `paging.Input` (`first`, `after`), `paging.Page[T]` (`{ data, pageInfo }`) and
`paging.Build(rows, in, cursorOf)`, which takes one row more than the page size to know `hasNextPage`
and encodes the cursor of the last row. `Encode` / `Decode` make opaque cursors; a cursor is
whatever the sort key needs (a time and an id), never an offset.

### Realtime

One WebSocket, `GET /v1/realtime` (`module/realtime`), over the `component/realtime` hub, which fans
out through `pubsub`, so with the Redis driver it works across API instances. Auth is the
`Sec-WebSocket-Protocol` header or the first message, through the same member check as HTTP
(token, live session, status, consent), repeated on every server ping (30 s) so a revoked session
cannot stay connected; `REALTIME_MAX_SOCKETS_PER_MEMBER` (default 10, per process) caps the sockets
of one member. Sign-out, revocation, ban and suspension close the member's sockets at once on every
instance (the request travels on `pubsub`, ENG-37). Close codes, which clients map (ENG-37):

| Code | Meaning | Client |
|---|---|---|
| 1001 | server shutting down (the hub waits for its sockets up to the shutdown budget) | reconnect with backoff |
| 4001 | session ended: sign-out, revocation, ban, suspension, expired or refused token | refresh once and reconnect, else show signed out |
| 4008 | too slow: a reader whose buffer filled was dropped | reconnect, refetch what is on screen |
| 4029 | too many sockets for the member | do not retry in a loop |

Any other close reconnects with backoff. Every message is an envelope
`{ type, data }` delivered to one member's sockets (ENG-38); a module sends with
`d.Realtime.SendToUser(...)` or `SendToRoom(...)`. Events are documented as a `oneOf` on the realtime
operation so Orval generates their types: each module declares its event structs
(`chats/transport/http`: `ChatMessageAddedEvent`, `ChatMessageUnsentEvent`) and `module/realtime` collects
them through `realtimeport.Source`, built before the modules that document events on its
operation. Clients: `core/api/realtime.ts` (web and mobile).

## Jobs and events

Background work runs on the `queue` component, never in a goroutine a request starts (ENG-102). A
module owns its lane: job names `<module>.<job-kebab>` and payloads (ids, JSON-serialisable) in
`model/jobs.go` (ENG-483), enqueued through a use case with its options and dedupe id (ENG-484), a handler
registered in `Module.Jobs(r queue.Registry)` that unmarshals the payload and calls a biz use case
(ENG-485, ENG-476), recurring work as `r.Schedule(id, cron, job, payload)` in UTC (ENG-103,
ENG-486). A payload that cannot be decoded is `queue.Permanent(err)`: no retry. A job name without
a handler fails and is retried, never completes silently.

### Domain events

A domain event is a topic `<module>.<pastTenseCamel>` declared in the owner's `model/events.go` with
its payload (ids and fields listeners need, JSON, never an entity) and re-exported from its `port`
(`chats.conversationOpened`, `chats.messageSent`; ENG-91). They travel on the Postgres outbox, not on
`pubsub` (which carries realtime fan-out only, ENG-36):

- **Publish** with `d.Events.Publish(ctx, topic, payload)` (`component/events`): one row into
  `outbox_events` on the transaction `ctx` carries (*Transactions*), so the event commits or rolls
  back with its cause. There is no per-module publish helper.
- **Listen** with `events.Listen[T](reg, lane, topic, handler)` in `Jobs(reg)`, which registers the
  job `<lane>.on-<topic-kebab>` on the module's lane. A listener is a thin handler that calls a
  use case and must be idempotent (ENG-474, ENG-485). The topic comes from the publisher's port,
  never a mirrored string; the listener decodes into its own struct of the fields it reads.
- **Relay** (worker role, `internal/app/events.go`): polls every second and wakes after a publishing
  commit, claims batches of 100 with `FOR UPDATE SKIP LOCKED` and enqueues one job per registered
  listener under the id `<lane>:on:<eventId>`; an event with no listener is marked relayed, a failed
  enqueue leaves the row (`attempts`, `last_error`). Delivery is at least once and once per
  cluster. No order is promised, even within a topic, so a listener checks the state it acts on
  (a match still active, a push not yet counted).
- **Retention**: `housekeeping.events-outbox-sweep` (04:40 UTC) deletes relayed rows older than 7
  days, 10 000 a run. `outbox_events` is a component table, `None` in the users registry.
- **Rolling deploy**: an old worker's relay does not know a listener the new code added, so that
  listener misses the events relayed meanwhile; ship a new listener with its workers replaced
  first, or accept the gap.
- Tests use `component/events/memory` (`Published(topic)`); the driver suite is
  `internal/testutil/contract/events.go`. `pnpm gen api:event` writes the topic, payload, port
  re-export and listener (*Generators*).

`cmd/api` runs HTTP and the workers in one process in `DEPLOY_MODE=single`; in `cluster` it is
`cmd/api --worker=false` beside `cmd/worker` (*Redis drivers and deploy modes*, ENG-488). The
OpenAPI dump registers handlers but starts no listener or relay.

## Runtime and production refusals

`internal/app` bounds everything that waits (ENG-575): server timeouts, a request deadline of
`REQUEST_TIMEOUT_MS` (15 s) on every operation except `/v1/realtime` and the provider webhooks
(`/v1/webhooks/*`, `/v1/email/events*`), past which a 5xx answers 503 `TEMPORARILY_UNAVAILABLE`;
`DB_STATEMENT_TIMEOUT_MS` (10 s) on every connection and the pool `DB_MAX_OPEN_CONNS` /
`DB_MAX_IDLE_CONNS` / `DB_CONN_MAX_LIFETIME_S`. `/healthz` is liveness and `/readyz` readiness
(database and cache ping within 1 s, 503 from the start of shutdown); both are plain Gin routes
outside the OpenAPI contract. On SIGTERM: `/readyz` turns 503 and the process serves for
`SHUTDOWN_DRAIN_MS` (5 s), then HTTP and the realtime hub (1001), then the queue, then the relay,
pub/sub, cache and database, all inside `SHUTDOWN_TIMEOUT_MS` (15 s). A full `memory` queue answers
an enqueue error after 100 ms instead of blocking the request.

With `APP_ENV=production` boot refuses, naming the var, a missing secret or JWT pair, the sample
JWT key, a `stub` screening or face-verification provider, and an empty `SMTP_HOST` (the log
mailer) (ENG-576, `internal/config/production.go`). Outside production both JWT vars empty make a
throwaway RSA pair at boot (`internal/config/security.go`): a fresh clone boots with the empty
`.env.example`, tokens end at a restart, and processes that must share tokens set a pair (the
`openssl` commands are in `.env.example`; `scripts/test-stack.sh` still sets an old sample pair,
allowed outside production). `PUBLIC_API_DOCS` serves `/docs` and `/openapi.*` in production,
`APP_STORE_ACCEPT_SANDBOX` lets a Production App Store environment accept Sandbox transactions,
`TRUST_PROXY_HOPS` is 0 unless a proxy sits in front. Every var is listed in `apps/api/.env.example`
(ENG-74).

## Database and migrations

GORM entities live in the module's `model/`; the table is the snake_case plural of the entity,
columns snake_case, instants `timestamptz(6)`, enum-valued columns `text` holding an `internal/enum`
type (ENG-120..127, ENG-402). No foreign keys across modules, only a bare `uuid` column (ENG-129).
Ids are `ids.New()` (UUID v7) and `updated_at` is set by the API: the database has no defaults for
them.

Schema changes are goose files in `migrations/` only (ENG-400): `pnpm --filter api db:new
<module>_<what> sql` or `pnpm gen api:migration <module> <what_snake>`, filled in under the `Up` and
`Down` markers, applied by `pnpm --filter api db:migrate` (`$DATABASE_URL`). An applied migration
is never edited (`check:migrations` compares with `origin/master`). Constraints the columns cannot
state are written in the migration with a comment naming their rule (ENG-401). A table that holds a
member id is listed in `module/users/registry.go` with what happens to its rows when the account is
purged (ENG-129); `check:user-data` fails otherwise.

## Mail templates

Transactional mail is rendered by `packages/email` (React Email) and sent by `component/mailer`.
`pnpm --filter @repo/email export:go` writes the templates to `component/mailer/templates/gen`
(gitignored, ENG-545); `pnpm generate` runs it and the API image build runs it in its `email` stage.
In a fresh worktree without it the templates are empty and a mail send answers 500, so run
`pnpm generate` after a clone or a pull.

## Checks

| Command | Enforces | Rule |
|---|---|---|
| `pnpm --filter api format:check` | gofmt | ENG-532 |
| `pnpm --filter api lint` | golangci-lint | ENG-532 |
| `pnpm --filter api typecheck` | `go build ./...` and `go vet ./...` | ENG-532 |
| `pnpm --filter api check:structure` | layers, module layout, directory names, the transaction carrier, table ownership | ENG-471, ENG-480, ENG-489, ENG-567 |
| `pnpm --filter api check:openapi` | the contract rules above | ENG-58, ENG-62, ENG-573 |
| `pnpm --filter api check:enums` | `internal/enum` and `codes.go` mirror `packages/core` | ENG-104, ENG-52, ENG-574 |
| `pnpm --filter api check:user-data` | tables with a member column are in the users registry | ENG-129 |
| `pnpm --filter api check:migrations` | file names, `Up` / `Down`, unique timestamps, baseline first, no edit of an applied one | ENG-400, ENG-550 |
| `pnpm lint:names` | file and folder names | ENG-351 |
| `pnpm check:go` | the first eight in one command | |

`pnpm typecheck:all` includes `check:go`. Tests are Go `_test.go` files next to the code: `pnpm
--filter api test` (`go test -race ./...`, no network, no real database, ENG-440..446) and `pnpm
--filter api test:http` (the real app on memory drivers against a throwaway Postgres, MinIO and
Mailpit that `scripts/test-stack.sh` starts; ENG-450..457). They run in test tickets only (ENG-441).

## Generators

```sh
pnpm gen api:module badges                                    # module, model + migration + registry entry
pnpm gen api:operation badges badgeSettings --no-input        # GET with no input
pnpm gen api:operation badges badges --paged                  # GET page { data, pageInfo }
pnpm gen api:operation badges awardBadge --mutation           # POST with a JSON body
pnpm gen api:operation badges adminBadges --admin --paged --permission SUPPORT_READ
pnpm gen api:job badges recount                               # job name, payload, enqueue helper, handler
pnpm gen api:job badges send-digest --cron "0 3 * * *"        # recurring, UTC
pnpm gen api:event badges awarded --listen notifications      # topic, event struct, listener
pnpm gen api:component search memory                          # component with its first driver
pnpm gen api:migration badges add_badge_level
```

Every target takes `--dry` and `--help`, never overwrites a file and prints what it could not do
under `next:` (ENG-510..515). `api:module` writes the module in the shape of ENG-350 with the marker comments
`// gen:store` (`biz/deps.go`), `// gen:operations` (`transport/http/routes.go`) and `// gen:jobs`
(`module.go`) where later targets insert code; `api:operation`, `api:job` and `api:event` refuse a
module without them (not yet on the convention) instead of guessing.

## Worked example: the `chats` module

`module/chats` is the reference: the shape `pnpm gen api:module` writes (ENG-350, ENG-512) with
every piece in use. Open the files next to this list.

| Piece | Where | Rule |
|---|---|---|
| Entity, errors, constants, events, job names and payloads | `model/conversation.go`, `message.go`, `errors.go`, `events.go`, `jobs.go` (`Lane`, `JobRetention`, `RetentionSchedule`), `constants.go` | ENG-121, ENG-483, ENG-91 |
| `Providers` and `New(d, Providers)` | `module.go` (one field per provider interface), wired by `provide("chats", …)` in `internal/app/modules.go` | ENG-571 |
| Use cases and the interfaces they consume | `biz/deps.go` (`Deps`, `Store` with `// gen:store`), one file per use case (`create_conversation.go`, `send_message.go`, `unsend_message.go`…), each a struct with `New<UseCase>(store, d)` and `Run` | ENG-473, ENG-481 |
| GORM store | `storage/store.go` (`Store`, `New`, `InTx`), `storage/conversations.go` (every query from `dbtx.Conn(ctx, s.db)`) | ENG-471, ENG-489 |
| Operations | `transport/http/routes.go` (`Handler`, `Register`, `// gen:operations`), `schemas.go` (shared wire structs), one file per operation (`unsend_message.go`…), tags `conversations` and `messages` | ENG-58, ENG-60, ENG-61, ENG-352, ENG-355 |
| Realtime events | wire frames in `transport/http/realtime.go` behind a biz-declared `Announcer`; `Module.RealtimeEvents` makes chats a realtime `Source` | ENG-38 |
| Jobs and schedule | `module.go` `Jobs`: the daily `housekeeping.chats-retention` schedule | ENG-102, ENG-485, ENG-486 |
| Listeners | `events.Listen(r, model.Lane, <owner>port.Topic…, handler.Run)` in `Jobs`; `notifications` hears `chats.messageSent` this way | ENG-474 |
| What it offers others | `port/port.go` (`Adapter`, `Metrics`, `Section`), `port/events.go` (topics re-exported) | ENG-475 |
| What it answers for consumers | `safety_reads.go` at the module root with `biz/`, `port/` and `storage/` twins | ENG-567 |
| Its adapters for providers | `internal/app/adapters_chats.go` (the default `ConversationGate`, mapping only) | ENG-571 |
| Member-data fate of its table | `module/users/registry.go` (`Table: "conversations"`) | ENG-129 |

### Add an operation to an existing module

1. The spec rule first (`apps/specs/specs/boilerplate/chat.md`, ENG-531).
2. `pnpm gen api:operation chats chatStats` (`--mutation`, `--paged`, `--no-input`, `--admin
   --permission <KEY>`; `pnpm gen --help`). It writes `biz/chat_stats.go` (the use case with its
   store interface, embedded in `biz.Store` at `// gen:store`), the storage method file,
   `transport/http/chat_stats.go` (input, output, mapper, `registerChatStats`) and the call at
   `// gen:operations` in `routes.go`. Fill them in.
3. A refusal is an `apperror` of `model/errors.go` (and `codes.go` plus core `ErrorCode`).
4. `pnpm --filter api openapi && pnpm --filter api check:openapi`, then `pnpm check:go`.
5. Clients: `pnpm generate` rewrites both Orval outputs; then
   `pnpm gen web:composable <feature> <use-name> --operation chatStats` and
   `pnpm gen mobile:hook <feature> <use-name> --operation chatStats` (ENG-131, ENG-230).

### Add a background job

`pnpm gen api:job chats remind` writes `JobRemind = "chats.remind"`, its payload and (with
`--cron "…"`) its schedule in `model/jobs.go`, `biz/remind.go` (the `Remind` use case with its enqueue
helper and dedupe id) and binds the handler at the `// gen:jobs` marker of `module.go`. The handler
stays thin: unmarshal, call the use case, return the error to retry or `queue.Permanent(err)` not to.
Compare `JobRetention` in `chats/module.go`. A job and its schedule id are stored in the queue: never
rename one that has shipped (ENG-102).

### Add an event, and react to another module's

`pnpm gen api:event safety muted --listen notifications` adds the topic and payload to `safety`'s
`model/events.go`, re-exports the topic and payload type from its `port/events.go`, and writes a
listener use case `On…` in `notifications`' `biz` and its `events.Listen` line at `// gen:jobs`. The
publisher calls `u.d.Events.Publish(ctx, model.TopicMuted, payload)` inside its transaction
(*Domain events*). `notifications` can hear `chats.messageSent` the same way: it imports the topic from
`chatsport`, never mirrors the string, and its listener use case decodes the fields it reads
(ENG-474).

### Add a module

1. The spec section (a rule prefix in the spec, `pnpm lint:spec`).
2. `pnpm gen api:module badges` (`--no-model` for no table). It writes the module in the shape above,
   its first migration, a `None` entry in `module/users/registry.go` and the line in
   `internal/app/modules.go`.
3. Fill the entity in `model/` and the migration; set the registry entry to `Purge` or `Keep` once
   the table holds member ids; `pnpm --filter api db:migrate`.
4. Operations, jobs and events with the targets above; a provider interface a use case needs is
   declared in that use case's file, added as a `Providers` field and filled in `modules.go` with an
   adapter in `adapters_<consumer>.go` (the provider answers from its own `<consumer>_reads.go`).
5. `pnpm check:go`, `pnpm generate`.

### Add a Redis deploy

1. Redis: `docker compose -f docker-compose.dev.yml up -d` locally, a managed Redis elsewhere.
2. Env of every process: `DEPLOY_MODE=cluster`, `REDIS_URL`, `CACHE_DRIVER=redis`,
   `PUBSUB_DRIVER=redis`, `QUEUE_DRIVER=redis`, the same JWT pair and secrets.
3. Run `cmd/api --worker=false` (any number) and `cmd/worker` (one or more); the compose example is
   `docker-compose.full-dev-deploy.yaml`.
4. Check `/readyz` on each API and that a schedule fires once (*Redis drivers and deploy modes*).

## Lessons

- Typecheck sees the wiring: an adapter that does not satisfy a consumer interface fails to compile
  in `internal/app`. What it cannot see is order and nil: `provide` (`internal/app/providers.go`)
  stops the boot naming the nil `Providers` field, and a module built before its provider takes a
  `<consumer>Late` holder.
- A no-op adapter that stays after its provider ships hides a missing feature: the `TODO(<task id>)`
  is the reminder, and `git grep "TODO(HF"` lists what is left (ENG-570).
- A store that ignores the transaction in `ctx` (`s.db` instead of `dbtx.Conn(ctx, s.db)`) asks the
  pool for a second connection while the first is held: under a burst the pool freezes
  (ENG-489, enforced by `check:structure`).
- The OpenAPI dump (`cmd/openapi`, `internal/app.Offline`) builds every module with a nil database
  and memory components: a module's `New` and `Register` must not use the database or dial
  anything, and a listener must not start in `Jobs` unless the registry is the live queue.
- The mail templates are generated: a send in a fresh worktree is a 500 until `pnpm generate`.
- `pnpm --filter api typecheck` reads `packages/core` only through the Go mirrors: a new core enum or
  error code that the API throws needs its mirror in the same commit (`check:enums`).
