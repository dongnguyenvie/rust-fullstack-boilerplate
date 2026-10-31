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

The NestJS + GraphQL API is replaced by a Go REST API (OpenAPI 3.1), so this repo becomes a
boilerplate whose backend is Go. Only the foundation of `docs/new-project.md` §2 (rows *Keep* and
*Adapt*) is ported; the dating modules are not. Infrastructure sits behind interfaces with in-memory
implementations first (cache, pub/sub, queue, rate limit); Redis or another backend is added later
as one more implementation selected by config. The Go API is built in `apps/api-go` beside the
NestJS `apps/api`; HF-3 moves the clients to REST, deletes NestJS and renames `apps/api-go` to
`apps/api`.

## Spec

Behaviour comes from the spec files of the kept areas in `apps/specs/specs/heart-flint/`
(`accounts.md`, `admin.md`, `app-settings.md`, `notifications.md`, `web.md`, `web-shell.md`) and
from the NestJS code in `apps/api/src/modules/<module>` (read it for behaviour, never copy its
structure). HF-2.2 rewrites the engineering rules (`engineering.md`) for Go and REST and drops the
business spec files. The *Design* below is binding for every phase until HF-2.2 lands.

## Design

### Decisions

| Topic | Decision |
|---|---|
| Scope | Ported: `auth` (email OTP, Google / Apple / Facebook, phone OTP with `SMS_PROVIDER` stub / `email` sandbox / twilio, device sessions, consent), `users` (adapted, §2), `files`, `app-config` (min version, maintenance, legal), `support`, `notifications` (push tokens and delivery, marketing consent / campaigns / unsubscribe, SES/SNS events), `admin` (password + TOTP, RBAC, admin accounts, audit log), email. Not ported: `photos`, `moderation`, `safety`, `subscriptions`, `chats`, `profiles`, `discovery`, `swipes`, `matches`, `@core/entitlements` |
| Onboarding | Minimal: a member signs up `ONBOARDING`, the `name` step sets `ACTIVE` (pitfall 10 of new-project.md) |
| Ban list / appeals ports of auth | Not ported (no moderation) |
| HTTP | Gin (latest) + huma v2 (`humagin` adapter): typed operations, OpenAPI 3.1 at `/openapi.yaml` and `/openapi.json`, docs at `/docs`. Base path `/v1`, port `7001` (`PORT`) |
| Contract for clients | `pnpm --filter api-go openapi` writes `apps/api-go/openapi.yaml` (OpenAPI 3.1, YAML) without a database (generated, gitignored, ENG-545). Web and mobile generate their service layer from it with Orval (HF-3), the REST counterpart of today's GraphQL codegen. Every operation has exactly one tag (its module, admin ones `admin-<module>`), so a client selects what it uses by tag |
| Database | Postgres (the existing dev container), GORM latest with `gorm.io/driver/postgres` (pgx). Tables and columns keep the names of the current Prisma schema for the kept models |
| Migrations | goose v3 SQL files in `apps/api-go/migrations`, `YYYYMMDDHHMMSS_<module>_<what>.sql`. HF-2.1 writes one baseline for every kept table (from `prisma migrate diff --from-empty --to-schema <trimmed copy>`, plus the hand-written CHECKs of kept tables); later phases add new files only |
| Realtime | None in the foundation (only `matches` and `chats` had subscriptions). The `pubsub` component exists for a later SSE / WebSocket transport |
| Jobs | `queue` component replaces BullMQ: named jobs, retries with backoff, delay, cron schedules; memory driver runs in the API process. `cmd/api --worker=false` and `cmd/worker` exist for the Redis driver later |
| Shared enums and error codes | `packages/core` stays the source for clients. Go mirrors the values it needs in `internal/enum` and `common/apperror/codes.go` with the same strings |

### Layout (`apps/api-go`)

Template: `/Users/nolan/Desktop/project-all/01-work/freelancer/heart-flint-workspace/ref-sources/g05-food-delivery-feature-section-15-distributed-tracing`.
Keep its idea (`component/<x>` = interface + one sub-package per implementation; `module/<x>` split
in layers; interfaces declared where they are consumed), rewrite the code.

```
apps/api-go/
  go.mod                  module api, go 1.27, tools: goose, golangci-lint
  package.json            name "api-go": dev, typecheck, lint, format, check:structure, openapi, db:migrate, db:new
  .golangci.yml
  cmd/api/main.go         HTTP server (+ in-process worker for the memory queue)
  cmd/worker/main.go      worker only (for a shared queue driver)
  cmd/openapi/main.go     writes openapi.yaml, no DB
  migrations/             goose SQL
  tools/checkstructure/   the structure check (Go)
  internal/config/        typed env (caarlos0/env v11), same names as apps/api/.env.example for kept features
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
  (`request_email_otp.go`), tests `_test.go`. ls-lint gets an `apps/api-go` block (HF-2.1).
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

```sh
pnpm --filter api-go format:check     # gofmt / goimports, no diff
pnpm --filter api-go lint             # go tool golangci-lint run ./...
pnpm --filter api-go typecheck        # go build ./... && go vet ./...
pnpm --filter api-go check:structure  # go run ./tools/checkstructure
pnpm lint:names                       # ls-lint, with the apps/api-go block
```

## Phases

| Phase | Title | Area | Model | Brainstorm | Blocked by |
|---|---|---|---|---|---|
| [HF-2.1](./phase-01-api-go-skeleton) | API Go: skeleton, components, conventions | api | opus | no | — |
| [HF-2.2](./phase-02-spec-go-rest) | Spec: foundation only, Go and REST rules | spec | opus | no | — |
| [HF-2.3](./phase-03-auth-users) | API Go: auth and users | api | opus | no | HF-2.1 |
| [HF-2.4](./phase-04-platform) | API Go: files, app-config, support, notifications, email | api | sonnet | no | HF-2.1 |
| [HF-2.5](./phase-05-admin) | API Go: admin console backend | api | sonnet | no | HF-2.1 |
| [HF-2.6](./phase-06-tests) | Tests: Go API unit and HTTP tests, boots | test | sonnet | no | HF-2.1, HF-2.2, HF-2.3, HF-2.4, HF-2.5 |
<!-- phases:end -->

## Success criteria

- [ ] `apps/api-go` builds, lints and passes `check:structure`; `openapi.yaml` lists every kept
      operation of `accounts.md`, `admin.md`, `app-settings.md`, `notifications.md`.
- [ ] Cache, pub/sub, queue and rate limit run on the memory drivers; a Redis driver needs only a new
      sub-package and a config value.
- [ ] The engineering rules describe Go and REST; business spec files are gone (HF-2.2).
- [ ] The test phase boots the API against the dev Postgres and the HTTP tests pass.

## Out of scope

- Clients on REST, NestJS removal, rename to `apps/api`, tooling cutover: HF-3.
- Redis drivers; realtime transport; the product rename of new-project.md §3.3.

## Open questions

- Product name and task prefix of the boilerplate (rename later, new-project.md §3.3).
