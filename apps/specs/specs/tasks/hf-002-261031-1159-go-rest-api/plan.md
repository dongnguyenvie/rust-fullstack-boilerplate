---
title: HF-2 Go REST API (foundation)
id: HF-2
kind: plan
priority: P0
owner:
specs: []
created: 2026-10-31
order: 2
---

# HF-2 Go REST API (foundation)

## Overview

Heart Flint stays the same dating product; its NestJS + GraphQL API is replaced by a Go REST API
(OpenAPI 3.1), written to a standard good enough to be the boilerplate of later products (they fork
it and strip the dating modules with `docs/new-project.md`). HF-2 builds the skeleton and the
foundation modules (`docs/new-project.md` §2 *Keep* / *Adapt* rows, with nothing cut); HF-3 ports
the dating modules; HF-4 moves the clients and deletes NestJS. Infrastructure sits behind interfaces with in-memory
implementations first (cache, pub/sub, queue, rate limit); Redis or another backend is added later
as one more implementation selected by config. The Go API is written directly in `apps/api` (package
`api`); HF-2.1 deletes the NestJS code. The NestJS source stays readable, read-only, as the behaviour
reference at `/Users/nolan/Desktop/project-all/01-work/freelancer/heart-flint-workspace/heart-flint-platform/apps/api`
(`REF` below). Client GraphQL codegen and client gates may be red until HF-4 moves them to REST.

## Spec

Behaviour comes from the whole spec in `apps/specs/specs/heart-flint/` (business rules do not
change) and from the NestJS code in `REF/src/modules/<module>` (read it for behaviour, never
copy its structure). HF-2.2 rewrites the engineering rules (`engineering.md`) for Go and REST. The
*Design* below is binding for every phase of HF-2, HF-3 and HF-4 until HF-2.2 lands.

## Design

### Decisions

| Topic | Decision |
|---|---|
| Scope | Every module and behaviour of the NestJS API, nothing cut. HF-2: skeleton, `auth`, `users` (all of it: passport, location, birthday, underage, onboarding steps), `files`, `appconfig`, `support`, `notifications`, `admin`, email, check scripts. HF-3: `profiles`, `photos`, `discovery`, `swipes`, `matches`, `chats` (+ calls), `moderation`, `safety`, `subscriptions` (+ entitlements) |
| Cross-module calls | The consumer declares the interface it needs in its own `biz` (Go idiom); `internal/app` wires the provider. A provider not merged yet is wired to a no-op adapter in `internal/app/noop.go` with a `// TODO(HF-x.y)` and a *Notes* line (e.g. auth's ban-list checker until HF-3.4) |
| Events between modules | Domain events on the `pubsub` component (`module/<x>/model/events.go`: topic names + payload structs); listeners in the consuming module |
| HTTP | Gin (latest) + huma v2 (`humagin` adapter): typed operations, OpenAPI 3.1 at `/openapi.yaml` and `/openapi.json`, docs at `/docs`. Base path `/v1`, port `7001` (`PORT`) |
| Contract for clients | `pnpm --filter api openapi` writes `apps/api/openapi.yaml` (OpenAPI 3.1, YAML) without a database (generated, gitignored, ENG-545). Web and mobile generate their service layer from it with Orval (HF-3), the REST counterpart of today's GraphQL codegen. Every operation has exactly one tag (its module, admin ones `admin-<module>`), so a client selects what it uses by tag |
| Database | Postgres (the existing dev container), GORM latest with `gorm.io/driver/postgres` (pgx). Tables and columns keep the names of the current Prisma schema for every model |
| Migrations | goose v3 SQL files in `apps/api/migrations`, `YYYYMMDDHHMMSS_<module>_<what>.sql`. HF-2.1 writes one baseline for every table (from `prisma migrate diff --from-empty --to-schema REF/prisma/schema`, plus every hand-written CHECK of the current baseline, ENG-401); later phases add new files only |
| Realtime | The 7 GraphQL subscriptions become one WebSocket endpoint `GET /v1/realtime` (`component/realtime`, coder/websocket): member-authenticated, envelope `{ type, data }`, fan-out through `pubsub` so a Redis driver scales it. Event payloads are OpenAPI components (the operation's documented response is a `oneOf` of them) so clients get generated types |
| Jobs | `queue` component replaces BullMQ (every lane of `@jobs`): named jobs, retries with backoff, delay, cron schedules; memory driver runs in the API process. `cmd/api --worker=false` and `cmd/worker` exist for the Redis driver later |
| Shared enums and error codes | `packages/core` stays the source for clients. Go mirrors the values it needs in `internal/enum` and `common/apperror/codes.go` with the same strings |

### Layout (`apps/api`)

Template: `/Users/nolan/Desktop/project-all/01-work/freelancer/heart-flint-workspace/ref-sources/g05-food-delivery-feature-section-15-distributed-tracing`.
Keep its idea (`component/<x>` = interface + one sub-package per implementation; `module/<x>` split
in layers; interfaces declared where they are consumed), rewrite the code.

```
apps/api/
  go.mod                  module api, go 1.27, tools: goose, golangci-lint
  package.json            name "api": dev, typecheck, lint, format, check:structure, openapi, db:migrate, db:new
  .golangci.yml
  cmd/api/main.go         HTTP server (+ in-process worker for the memory queue)
  cmd/worker/main.go      worker only (for a shared queue driver)
  cmd/openapi/main.go     writes openapi.yaml, no DB
  migrations/             goose SQL
  tools/checkstructure/   the structure check (Go)
  internal/config/        typed env (caarlos0/env v11), same names as REF/.env.example
  internal/platform/      Deps: the components a module receives (no service locator)
  internal/app/           builds Deps from config, module list (modules.go), router, graceful shutdown
  internal/enum/          enums mirrored from packages/core
  common/                 apperror (RFC 9457 problem+json with `code`), paging ({ data, pageInfo }), clock, ids, validate
  middleware/             recover, request id, access log, CORS, member auth, admin auth, RequirePermission, rate limit
  component/
    cache/        Cache (Get/Set/Delete/Incr with ctx, []byte, ttl, error) + Typed[T] codec; memory/
    pubsub/       PubSub (Publish/Subscribe with ctx, close) ; memory/
    queue/        Queue (Enqueue, EnqueueIn, Register handler, Schedule cron) ; memory/
    ratelimit/    fixed-window limiter on Cache
    tokenprovider/ Provider ; jwt/ (golang-jwt v5, keys JWT_PRIVATE_KEY / JWT_PUBLIC_KEY)
    hasher/       Hasher (Hash, Verify) ; argon2id/
    crypto/       field encryption AES-256-GCM (APP_ENCRYPTION_KEY), HMAC helpers
    uploadprovider/ Provider (PresignPut, PresignGet, Head, Delete) ; s3/ (aws-sdk-go-v2)
    mailer/       Mailer ; smtp/ (wneessen/go-mail), log/
    sms/          Sender ; stub/, email/ (ACC-155 sandbox), twilio/
    push/         Sender ; expo/
    audit/        Writer (admin audit log rows)
    realtime/     WebSocket hub over pubsub (connections per member, send to member / room)
    imageproc/    Processor interface (HEIC→JPEG, metadata strip, resize, blur); driver chosen in HF-3.1
    observability/ slog setup, OpenTelemetry tracing (OTLP, off without endpoint), sentry-go, posthog-go
  module/<name>/
    module.go     package <name>: New(platform.Deps) *Module, Register(huma.API), Jobs(queue.Registry)
    model/        entities (GORM tags), errors (apperror values), constants
    biz/          one file per use case; the interfaces it needs are declared in that file
    storage/      GORM implementations of the biz interfaces
    transport/http/ huma operations: input/output structs, calls biz, no DB
    port/         (only if other modules need it) interfaces + DTOs other modules may import
```

### Conventions

- **Layers** (enforced by `check:structure`): `biz` never imports gin, huma, gorm or `transport`;
  `storage` never imports `transport`; `transport` never imports `storage`. A module imports another
  module only through `module/<other>/port`. `component/*` never imports `module/*`.
- **Operations**: `operationId` camelCase, the name of the GraphQL operation it replaces where one
  exists (`requestEmailOtp`); staff operations start with `admin` and live under `/v1/admin/...`.
  Paths kebab-case plural nouns (`/v1/me`, `/v1/auth/email-otp`, `/v1/admin/users/{id}`). One tag
  per module (`admin-<module>` for staff operations). Request and response bodies are named structs; JSON camelCase; times RFC 3339 UTC.
- **Errors**: `apperror.New(status, code, message)`; codes are the strings of
  `packages/core/src/constants/error-code.ts`; the response is `application/problem+json` with
  `code`; internal errors are logged with the request id and returned as `INTERNAL`.
- **Pages**: `{ data: [...], pageInfo: {...} }`, the same `pageInfo` fields as today's GraphQL pages.
- **Auth**: `Authorization: Bearer <access JWT>`; refresh and sessions as `accounts.md` and the NestJS
  `auth` module do today. Admin auth is separate (own token audience).
- **Wiring**: `internal/app/modules.go` is the one list of modules; each phase appends its line.
- **Files**: Go conventions: package directories lowercase without separators, files snake_case
  (`request_email_otp.go`), tests `_test.go`. ls-lint gets an `apps/api` block (HF-2.1).
- **Libraries**: latest stable at the time (`go get <module>@latest`); exact versions in `go.mod`.
  Never from the template: `dgrijalva/jwt-go`, `go.opencensus.io`, `aws-sdk-go` v1, md5 passwords,
  `googollee/go-socket.io`, `btcutil`, `db.Debug()`, panics for control flow, `interface{}` caches.
- **Template bugs not to copy**: the cache stored pointers that callers then mutated
  (`user.Mask()`), expired keys with a goroutine per key that overwrote newer values, never deleted
  keys, cached users forever (a banned user stayed signed in); the local pub/sub read its map
  without the lock and ignored `ctx`; `asyncjob` slept without `ctx`.
- **Each implementation of a component interface** must behave the same (the test phase runs one
  shared suite per interface against every implementation).

### Gates of every API phase (from the repo root; no tests, no DB, no server)

The check scripts of HF-2.6 join this list once merged (`check:openapi`, `check:enums`,
`check:user-data`, `check:migrations`).

```sh
pnpm --filter api format:check     # gofmt / goimports, no diff
pnpm --filter api lint             # go tool golangci-lint run ./...
pnpm --filter api typecheck        # go build ./... && go vet ./...
pnpm --filter api check:structure  # go run ./tools/checkstructure
pnpm lint:names                       # ls-lint, with the apps/api block
```

## Phases

| Phase | Title | Area | Model | Brainstorm | Blocked by |
|---|---|---|---|---|---|
| [HF-2.1](./phase-01-api-go-skeleton) | API Go: skeleton, components, conventions | api | opus | no | — |
| [HF-2.2](./phase-02-spec-go-rest) | Spec: Go and REST engineering rules | spec | opus | no | — |
| [HF-2.3](./phase-03-auth-users) | API Go: auth and users | api | opus | no | HF-2.1 |
| [HF-2.4](./phase-04-platform) | API Go: files, app-config, support, notifications, email | api | sonnet | no | HF-2.1 |
| [HF-2.5](./phase-05-admin) | API Go: admin console backend | api | sonnet | no | HF-2.1 |
| [HF-2.6](./phase-06-tooling) | Tooling: Go check scripts | infra | sonnet | no | HF-2.1 |
| [HF-2.7](./phase-07-tests-foundation) | Tests: Go API foundation unit and HTTP tests, boots | test | sonnet | no | HF-2.1, HF-2.2, HF-2.3, HF-2.4, HF-2.5, HF-2.6, HF-2.8, HF-2.9, HF-2.10, HF-2.11, HF-2.12, HF-2.13, HF-2.14 |
| [HF-2.8](./phase-08-fix-foundation-wiring-gaps-admin-invite) | Fix: Foundation wiring gaps: admin invite mail is plain text (module/admin/module.go TODO HF-2.4, use the admin-invite template), the appconfig maintenance / force-update gate is not installed on the /v1 group (APP-25, APP-26; appconfig.Module.Gate in internal/app/http.go), component/push Message lacks channelId / priority / ttl / collapseId and Sender has no receipts call (CHA-116, NTF-3) | api | sonnet | no | HF-2.3, HF-2.4, HF-2.5, HF-3.1, HF-3.2, HF-3.3, HF-3.4, HF-3.5 |
| [HF-2.9](./phase-09-fix-openapi-dump-panics-duplicate-schema) | Fix: OpenAPI dump panics: duplicate schema name Place (users biz.Place and profiles biz.Place) | api | sonnet | no | — |
| [HF-2.10](./phase-10-fix-api-wiring-pass-2-pushgate) | Fix: API wiring pass 2: PushGate, safety members / matches / conversations / swipes / snapshot, admin user index report / flag filters and users ExportSources are still no-ops | api | opus | no | — |
| [HF-2.11](./phase-11-fix-adminsetaccountrole-put-v1-admin-accounts) | Fix: adminSetAccountRole PUT /v1/admin/accounts/{id}/role does not declare its id path parameter, so openapi.yaml is invalid | api | haiku | no | — |
| [HF-2.12](./phase-12-fix-a-denied-admin-permission-is) | Fix: A denied admin permission is not written to the audit log as permission_denied (ADM-6, ADM-15): middleware.RequirePermission only returns PERMISSION_REQUIRED | api | sonnet | no | — |
| [HF-2.13](./phase-13-fix-admin-account-changes-are-audited) | Fix: Admin account changes are audited after the change commits, not in the same transaction (accounts.go record after store call): a failed audit write leaves an unaudited change | api | sonnet | no | — |
| [HF-2.14](./phase-14-fix-metrics-backfill-admin-metrics-backfill) | Fix: Metrics backfill (admin.metrics.backfill, ADM-42) is never enqueued when daily_metrics is empty at start-up | api | sonnet | no | — |
<!-- phases:end -->

## Success criteria

- [ ] `apps/api` builds, lints and passes every check script; `openapi.yaml` lists every
      operation of the foundation spec files (HF-2) and of the dating ones (HF-3).
- [ ] Cache, pub/sub, queue and rate limit run on the memory drivers; a Redis driver needs only a new
      sub-package and a config value.
- [ ] The engineering rules describe Go and REST (HF-2.2); business rules are unchanged.
- [ ] The test phase boots the API against the dev Postgres and the HTTP tests pass.

## Out of scope

- Dating modules (HF-3); clients on REST, NestJS removal, rename to `apps/api`, docs standard (HF-4).
- Redis drivers (the interfaces and the shared test suites make them a later, small ticket).

## Open questions

- Product name and task prefix of the boilerplate (rename later, new-project.md §3.3).
