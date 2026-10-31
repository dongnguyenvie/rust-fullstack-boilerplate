# API architecture

How `apps/api` (Go: Gin, huma v2 on OpenAPI 3.1, GORM on Postgres, goose migrations) is laid out and
what may import what. The rules with IDs live in `apps/specs/specs/heart-flint/engineering.md`
*API structure* (ENG-470..488), *API module conventions* (ENG-350..356), *REST contract and
pagination* (ENG-58..66, ENG-572, ENG-573), *API errors* (ENG-51..57), *API runtime conventions*
(ENG-89..104), *Database schema* (ENG-120..130), *Migrations and seed* (ENG-400..405), *API tests*
(ENG-440..457) and *Generators* (ENG-510..517); this page is the map and the reasons. Day-to-day
commands are in `apps/api/README.md`.

## Layout

```
apps/api/
  cmd/
    api/                    HTTP server and, by default, the queue workers in the same process (ENG-488)
    worker/                 queue workers only, for a shared queue driver
    openapi/                prints the OpenAPI YAML: no database, no network
    seed/                   idempotent seed, demo members behind -demo-only (ENG-403, ENG-404)
  internal/
    config/                 the one place that reads env vars: typed structs, the names of .env.example (ENG-73)
    platform/               Deps: the components a module receives, passed explicitly (ENG-571)
    app/                    the wiring: builds Deps from config (deps.go), the module list and the
                            cross-module adapters (modules.go, wiring.go, noop.go), the router (http.go)
    enum/                   Go mirrors of the enums of packages/core, same strings (ENG-104, ENG-574)
    testutil/               booting the app for HTTP tests, clients, builders, fakes (ENG-440, ENG-565)
  common/                   apperror (+ codes.go), paging, clock, ids (UUID v7), validate, reqctx, dbtx
  middleware/               recover, request context, access log, CORS, auth guards, permissions, rate limit
  component/<x>/            infrastructure behind an interface, one sub-package per driver (ENG-569)
  module/<m>/               one domain module (ENG-350):
    module.go               New(platform.Deps, options…), Register(huma.API), Jobs(queue.Registry)
    model/                  GORM entities, errors, events, job names and payloads, constants
    biz/                    one use case per file, with the interfaces it needs declared in that file
    storage/                GORM implementations of those interfaces
    transport/http/         huma operations: input and output structs, one file per operation
    port/                   only if other modules use it: adapters, DTOs, topics re-exported
  migrations/               goose SQL: <YYYYMMDDHHMMSS>_<module>_<what>.sql (ENG-400)
  tools/<check>/            the Go programs behind the `check:*` scripts
  scripts/test-stack.sh     the throwaway Postgres / MinIO / Mailpit stack of the HTTP tests
  openapi.yaml              written by `pnpm --filter api openapi`, gitignored; the input of both Orval configs
```

Packages are lowercase without separators, files snake_case (`pnpm lint:names`, ENG-351). The Go
module is `api`: imports are full paths (`api/common/apperror`), another module only as
`api/module/<other>/port` (ENG-354, ENG-475).

Read `module/matches` (a consumer of four modules, a job lane, listeners, realtime events, a port)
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

- `biz` importing gin, huma, gorm or `transport`; `storage` importing `transport` or `transport`
  importing `storage` (ENG-471);
- a module importing another module's package other than `port` (ENG-475);
- `component/*`, `common/*`, `middleware` or `internal/{config,platform,enum}` importing `module/*`
  (ENG-470);
- a wrong module layout or directory name.

There is no module-layer table to maintain: the Go compiler refuses an import cycle (ENG-472), so
the graph is acyclic by construction, and the question for a new edge is only who declares the
interface.

### Consumer-declared interfaces and the wiring

A use case declares, in its own file, the interfaces it needs: its storage, a component it uses
narrowly, and what it asks of another module (ENG-473). `matches/biz/deps.go` declares `Profiles`,
`Blocks`, `Entitlements` and `LikePreviews`; the provider modules never see these names. The
wiring does the matching:

```go
// module/matches/module.go: the options the wiring fills
func WithProviders(p biz.Profiles, b biz.Blocks, e biz.Entitlements, previews biz.LikePreviews) Option
// internal/app/modules.go
mt := matches.New(d, matches.WithProviders(pr.Port(), sf.Port(), sb.Entitlements(), ph.Port()))
```

`pr.Port()` is an adapter from `module/profiles/port` that satisfies `biz.Profiles` structurally.
Go interfaces are satisfied without an `implements`, so a wrong adapter is a compile error in
`internal/app`, not a boot failure (ENG-571). Three more cases:

- **A provider that is not built yet** (the dependency order of `internal/app/modules.go` puts it
  after its consumer): a late binding in `internal/app/wiring.go` / `noop.go`, like
  `latePassports`, which hands the users module's passports to subscriptions. A consumer whose
  provider module does not exist yet gets a no-op adapter that answers the neutral value (no ban,
  no block, the free tier) with a `// TODO(<task id>)` naming the task that replaces it (ENG-570).
- **Reading another module's data** goes through a reader interface the owner provides, never a
  query on its tables: the import check cannot see a table read (ENG-567). `safety` reading
  `matches` uses `matches/port.Adapter`.
- **Reacting to another module's event**: subscribe to the topic the other module's `port`
  re-exports, in a listener of your own biz, which calls one of your use cases (ENG-474, ENG-91).
  `matches` listens to `users.deleted`, `users.purged` and `chats.messageSent` (`Module.Jobs`).

## Components and drivers

A component is infrastructure behind an interface: `component/<x>/<x>.go` holds the interface and
the shared pieces, each implementation is a sub-package (`cache/memory`), picked in
`internal/app/deps.go` from an env var (`CACHE_DRIVER`, `PUBSUB_DRIVER`, `QUEUE_DRIVER`; ENG-569).
Modules receive the interface through `platform.Deps` and never learn the driver. `memory` is the
only driver of cache, pub/sub and queue today (rate limiting runs on the cache; the realtime hub
runs on pub/sub), which is why a local API needs no Redis and the HTTP tests need none either.

The components: `audit`, `cache`, `crypto`, `faceverify`, `hasher`, `imageproc`, `mailer`,
`observability`, `pubsub`, `push`, `queue`, `ratelimit`, `realtime`, `screening`, `sms`,
`storeverify`, `tokenprovider`, `uploadprovider`. A few have several implementations already (`mailer/smtp`
and `mailer/log`, `sms/{twilio,stub,email}`); the three with a `memory` driver are the ones a
Redis driver would extend.

### Add a Redis driver (cache, as the example)

`pubsub` and `queue` go the same way with their own interface. Nothing outside `component/cache`
and `internal/{config,app}` changes; the modules are not touched.

1. **Generate the skeleton.** `pnpm gen api:component cache redis` adds `component/cache/redis/`
   (the implementation and its test) and `component/cache/cachetest/` (the suite every driver
   passes) next to the existing interface; an existing component gets only the new driver
   (`--dry` prints the plan). Move the `memory` driver's own assertions (`memory_test.go`) into
   `cachetest` when you add the second driver, so both run the same suite.
2. **Implement the interface** of `component/cache/cache.go` with the same behaviour as `memory`:
   values are copied in and out; ttl `0` means no expiry; `Incr` on a missing key starts at 0 and
   sets the ttl, on an existing key it keeps the expiry (a fixed window, the rate limiter depends
   on it) and returns `ErrNotInteger` on a non-integer; every call honours `ctx`; `Close` makes
   later calls fail. Use the key prefix `REDIS_KEY_PREFIX` already in config.
3. **Config.** `internal/config/config.go` already has the `Redis` struct (`REDIS_HOST`, `REDIS_PORT`,
   `REDIS_PASSWORD`, `REDIS_DB`, `REDIS_QUEUE_DB`, `REDIS_KEY_PREFIX`; ENG-73) and `Load` refuses any
   driver other than `memory`: add `redis` to the accepted values for that variable, and keep
   `.env.example` in step (ENG-405).
4. **Pick it.** In `internal/app/deps.go`, `memoryDrivers` returns the three memory
   implementations; replace it with a function that switches on `cfg.CacheDriver` (and the other two
   when you add them), builds the Redis client once, registers its `Close` with `rt.onClose`, and
   keep `Offline` (the OpenAPI dump) on the memory drivers: it must not dial anything.
5. **Test.** `go test ./component/cache/...` runs the shared suite against the new driver. A real
   Redis in tests is a container of `scripts/test-stack.sh`; without one the Redis test skips, and
   the HTTP tests keep using `memory` (ENG-442, ENG-452).
6. **The queue** is the one that changes deployment: with a shared queue driver run
   `cmd/api --worker=false` (or `JOBS_WORKERS=off`) beside one or more `cmd/worker` (ENG-488). A
   job name, its payload and its schedule id outlive a deploy (they are stored), so a rename ships
   as a new job beside the old one (ENG-102, ENG-483).
7. **Gates.** `pnpm --filter api typecheck`, `lint`, `check:structure`; a component never imports
   `module/*`, so a driver that needs module data is a design error (ENG-470).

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
out through `pubsub` so it works across API instances once the pub/sub driver is shared. Auth is the
`Sec-WebSocket-Protocol` header or the first message. Every message is an envelope
`{ type, data }` delivered to one member's sockets (ENG-38); a module sends with
`d.Realtime.SendToUser(...)` or `SendToRoom(...)`. Events are documented as a `oneOf` on the realtime
operation so Orval generates their types: each module declares its event structs
(`matches/transport/http`: `MatchCreatedEvent`, `MatchRemovedEvent`) and `module/realtime` collects
them through `realtimeport.Source`, built before the modules that document events on its
operation. Clients: `core/api/realtime.ts` (web and mobile).

## Jobs and events

Background work runs on the `queue` component, never in a goroutine a request starts (ENG-102). A
module owns its lane: job names `<module>.<job-kebab>` and payloads (ids, JSON-serialisable) in
`model/jobs.go` (ENG-483), one helper per job that enqueues with its options (ENG-484), a handler
registered in `Module.Jobs(r queue.Registry)` that unmarshals the payload and calls a biz use case
(ENG-485, ENG-476), recurring work as `r.Schedule(id, cron, job, payload)` in UTC (ENG-103,
ENG-486). A payload that cannot be decoded is `queue.Permanent(err)`: no retry. A job name without
a handler fails and is retried, never completes silently.

A domain event is a `pubsub` topic `<module>.<pastTenseCamel>` declared in the owner's `model`
(`matches.created`, `matches.unmatched`, `chats.messageSent`; ENG-91), published after commit.
Listeners start in `Jobs` for the worker role only (`if _, ok := r.(queue.Queue)`): the OpenAPI
dump registers handlers but starts no listener.

`cmd/api` runs HTTP and the workers in one process (the only mode of the memory queue);
`cmd/api --worker=false` or `JOBS_WORKERS=off` serves only HTTP and enqueues, `cmd/worker` runs only
the workers (ENG-488).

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
| `pnpm --filter api check:structure` | layers, module layout, directory names | ENG-471, ENG-480 |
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
under `next:` (ENG-510..515). `api:module` writes the marker comments `// gen:operations`
(`transport/http/http.go`) and `// gen:jobs` (`module.go`) where later targets insert code: a module
written by hand has none, and the generator then stops with "has no marker" until you add the line.

## Worked example: the `matches` module

What a module looks like when all the pieces exist; open the files next to this list.

| Piece | Where | Rule |
|---|---|---|
| Entity, errors, constants, job names and payloads, topics | `module/matches/model/model.go` (`Match`, `JobExpire`, `CronExpirySweep`, `TopicCreated`) | ENG-121, ENG-483, ENG-91 |
| Use cases and the interfaces they consume | `biz/matches.go`, `biz/likes_you.go`, `biz/reader.go`; `biz/deps.go` (`Profiles`, `Blocks`, `Entitlements`, `LikePreviews`, `Store`) | ENG-473, ENG-481 |
| GORM store | `storage/store.go` (`LockPair`, `InsertMatch` with `ON CONFLICT DO NOTHING`) | ENG-471 |
| Operations (`matches`, `unseenMatches`, `match`, `markMatchSeen`, `unmatch`, `extendMatch`, likes-you) | `transport/http/http.go`, tag `matches`, paths `/v1/matches`, `/v1/matches/{id}/unmatch` | ENG-58, ENG-60, ENG-61 |
| Realtime events documented on `GET /v1/realtime` | `MatchCreatedEvent`, `MatchRemovedEvent` in `transport/http/http.go` | ENG-38 |
| Jobs: `matches.expire` (one per match, at `expires_at`) and the hourly `matches.expiry-sweep` | `module.go` `Jobs`, handlers call `Matches.Expire` / `Sweep` | ENG-102, ENG-485, ENG-486 |
| Listeners: `users.deleted`, `users.purged`, `chats.messageSent` (mirrored in its own `model`) | `module.go` `listen` | ENG-474 |
| What it offers others | `module/matches/port` (`Adapter`: state of a match, ended matches), `Matcher()` for swipes, `Deck()` for discovery, `MetricSource()` and `UserDetailSection()` for the admin console | ENG-475 |
| Its place in the wiring | one `matches.New(d, matches.WithProviders(...))` in `internal/app/modules.go`, after the modules it consumes | ENG-571 |
| Member-data fate of its table | `module/users/registry.go` (`Table: "matches"`, kept ended so a pair never matches again) | ENG-129 |

### Add an operation to an existing module

1. The spec rule first (`apps/specs/specs/heart-flint/matching.md`, ENG-531).
2. `module/matches/biz/<use_case>.go`: the use case, with any new interface it needs declared in
   that file; the storage method in `storage/`.
3. `transport/http/`: the input and output structs (a named response, ENG-60) and one more
   `huma.Register(api, op("matchStats", http.MethodGet, "/matches/stats", "..."), handler)` in
   `Register`, which already applies the module's tag and `MemberAuth`. In a generated module,
   `pnpm gen api:operation <module> <fooBar>` writes both files and the call; `matches` is
   hand-written, so add the `// gen:operations` marker in `Register` first if you want the generator.
4. A refusal is an `apperror` of the module's `model/errors.go` (and `codes.go` plus core
   `ErrorCode`).
5. `pnpm --filter api openapi && pnpm --filter api check:openapi`, then `pnpm check:go`.
6. Clients: `pnpm generate` rewrites both Orval outputs; then
   `pnpm gen web:composable <feature> <use-name> --operation matchStats` and
   `pnpm gen mobile:hook <feature> <use-name> --operation matchStats` (ENG-131, ENG-230).

### Add a background job

`pnpm gen api:job matches remind` writes `JobRemind = "matches.remind"` and its payload struct in
`model/jobs.go`, `biz/remind_job.go` (an `EnqueueRemind` helper with a dedupe id and
`Service.RunRemind`) and binds the handler at the `// gen:jobs` marker of `module.go`; add the
marker first in `matches`, as above. The handler stays thin: unmarshal, call the use case, return
the error to retry or `queue.Permanent(err)` not to. Compare `JobExpire` in `matches/module.go`. A
job and its schedule id are stored in the queue: never rename one that has shipped (ENG-102).

### React to another module's event

`matches` must keep a match alive when a message is sent, but never imports `chats`: it mirrors the
topic in its own `model` (`TopicMessageSent = "chats.messageSent"`, ENG-91) and its listener
(`Module.onMessageSent`) calls its own use case `Matches.MessageSent` (MAT-61). Where the owner's
`port` already re-exports its topics, import them from there instead (ENG-474). For a new event,
`pnpm gen api:event safety muted --listen notifications` adds the topic and payload to `safety` and
a listener in `notifications`.

### Add a module

1. The spec section (a rule prefix in the spec, `pnpm lint:spec`).
2. `pnpm gen api:module badges` (`--no-model` for no table). It writes the module, its first
   migration, a `None` entry in `module/users/registry.go` and the line in `internal/app/modules.go`.
3. Fill the entity in `model/model.go` and the migration; set the registry entry to `Purge` or
   `Keep` once the table holds member ids; `pnpm --filter api db:migrate`.
4. Operations, jobs and events with the targets above; wire consumers' interfaces in
   `internal/app/modules.go` when it needs another module.
5. `pnpm check:go`, `pnpm generate`.

## Lessons

- Typecheck sees the wiring: a consumer interface a provider does not satisfy fails to compile in
  `internal/app`. What it cannot see is order: a module built before its provider needs a late
  binding (`latePassports`) and a nil check, or the API starts and panics on the first call.
- A no-op adapter that stays after its provider ships hides a missing feature: the `TODO(<task id>)`
  is the reminder, and `git grep "TODO(HF"` lists what is left (ENG-570).
- The OpenAPI dump (`cmd/openapi`, `internal/app.Offline`) builds every module with a nil database
  and memory components: a module's `New` and `Register` must not use the database or dial
  anything, and a listener must not start in `Jobs` unless the registry is the live queue.
- The mail templates are generated: a send in a fresh worktree is a 500 until `pnpm generate`.
- `pnpm --filter api typecheck` reads `packages/core` only through the Go mirrors: a new core enum or
  error code that the API throws needs its mirror in the same commit (`check:enums`).
