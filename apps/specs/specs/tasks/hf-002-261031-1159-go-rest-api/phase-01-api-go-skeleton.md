---
title: "HF-2.1 API Go: skeleton, components, conventions"
id: HF-2.1
kind: phase
plan: HF-2
status: done
area: api
model: opus
brainstorm: no
priority: P0
owner: task/hf-2-1
branch: plan/hf-2
blocked_by: []
specs: []
created: 2026-10-31
updated: "2026-10-31"
order: 1
started: "2026-10-31"
finished: "2026-10-31"
---

# HF-2.1 API Go: skeleton, components, conventions

Plan: [HF-2](./plan)

## Goal

`apps/api-go` exists with the layout, components, middleware, config, baseline migration, OpenAPI
dump and the four gates of [HF-2](./plan) green, so HF-2.3..HF-2.5 only add modules.

## Spec

The *Design* of [HF-2](./plan) (binding). Env names: `apps/api/.env.example`. Error codes:
`packages/core/src/constants/error-code.ts`. Permissions: `packages/core/src/constants/rbac.ts`.

## Files owned

- Create: `apps/api-go/**` (except `module/{auth,users,files,app-config→appconfig,support,notifications,admin}`,
  which later phases create), `.ls-lint.yml` block for `apps/api-go`.
- Modify: `.gitignore` (`apps/api-go/openapi.yaml`, `apps/api-go/bin`), `.ls-lint.yml`,
  `turbo.json` only if needed for the `api-go` tasks.

## Steps

1. Read [HF-2](./plan) *Design* and `docs/new-project.md` §2 (what is kept). Skim the template
   (path in the plan) for the shape; write new code.
2. `go mod init api` in `apps/api-go`, `go 1.27`; `go get <module>@latest` for: gin, huma v2
   (+ `humagin`), gorm + postgres driver, caarlos0/env v11, golang-jwt v5, x/crypto, aws-sdk-go-v2
   (s3, presign, config), wneessen/go-mail, robfig/cron v3, otel (sdk, otlptracehttp, otelgin),
   sentry-go, posthog-go. `go get -tool github.com/pressly/goose/v3/cmd/goose@latest` and
   `go get -tool github.com/golangci/golangci-lint/v2/cmd/golangci-lint@latest`.
3. `package.json` (`"name": "api-go"`, `"private": true`) scripts: `dev` (`go run ./cmd/api`),
   `typecheck` (`go build ./... && go vet ./...`), `lint` (`go tool golangci-lint run ./...`),
   `format` (`go tool golangci-lint fmt`), `format:check` (`test -z "$(gofmt -l .)"`),
   `check:structure` (`go run ./tools/checkstructure`), `openapi` (`go run ./cmd/openapi > openapi.yaml`),
   `db:migrate` (`go tool goose -dir migrations postgres "$DATABASE_URL" up`), `db:new`
   (`go tool goose -dir migrations create`). `.golangci.yml` (v2): default + errcheck, govet,
   staticcheck, revive, errorlint, bodyclose, noctx, sqlclosecheck, gosec, misspell; formatters
   gofmt, goimports.
4. `internal/config`, `internal/platform` (Deps), `internal/app` (build Deps by driver:
   `CACHE_DRIVER`, `PUBSUB_DRIVER`, `QUEUE_DRIVER` default `memory`; huma API on Gin with `/v1`
   group, `/healthz`, `/openapi.json`, `/docs`; `modules.go` with an empty list and a comment that
   each module appends one line; graceful shutdown with `SHUTDOWN_TIMEOUT_MS`).
   `cmd/api`, `cmd/worker`, `cmd/openapi` (registers every module on a huma API without DB/network).
5. `common/`: `apperror` (+ `codes.go` mirroring the error codes the kept modules use, and the huma
   error override to problem+json with `code`), `paging` (cursor + limit input, `Page[T]` output
   with the `pageInfo` fields of the current GraphQL pages), `clock`, `ids` (same id format as
   Prisma's current ids), `validate`. `internal/enum`: the kept enums of `packages/core`.
6. `component/*` exactly as the plan's layout, interfaces first, memory implementations
   concurrency-safe (mutex, expiry stored per entry + janitor, copies of `[]byte`, ctx honoured,
   `Close`). `queue/memory`: worker pool, retries with exponential backoff, dead letters logged,
   cron via robfig/cron. `ratelimit` on `cache.Incr`. `observability`: slog JSON, OTel tracer
   provider (no-op without `OTEL_EXPORTER_OTLP_ENDPOINT`), sentry, posthog (no-op without keys).
7. `middleware/`: recover (to problem+json), request id, access log, CORS (`CORS_ALLOWED_ORIGINS`),
   `MemberAuth(validator)` and `AdminAuth(validator)` taking interfaces that auth / admin implement,
   `RequirePermission(perm)`, rate limit per route key. Expose them as huma middlewares too.
8. Baseline migration: copy `apps/api/prisma/schema` to a temp dir, delete the models of removed
   modules and the dating columns (`docs/new-project.md` §2 *Database*), run
   `pnpm --filter api exec prisma migrate diff --from-empty --to-schema <temp dir> --script` into
   `migrations/<ts>_baseline.sql` with goose `-- +goose Up/Down` markers; append the CHECKs of kept
   tables from the current baseline (ENG-401). Keep table and column names.
9. `tools/checkstructure`: walks `module/*` and `component/*` with `go/parser`; fails on the layer
   rules of the plan's *Conventions*, on a module folder missing `module.go`, `model`, `biz`,
   `transport/http`, and on a directory name with `-` or `_` under `apps/api-go`.
10. `.ls-lint.yml`: `apps/api-go: { .dir: lowercase, .go: snakecase, .sql: regex:^[0-9]{14}_[a-z0-9_]+$ }`;
    ignore `apps/api-go/bin`.
11. `apps/api-go/README.md` (short): layout, how to add a module, how to add a driver (e.g.
    `component/cache/redis` + `CACHE_DRIVER=redis`), the gate commands.
12. One example module is not needed; `/healthz` proves the wiring.

## Acceptance

- [x] `go run ./cmd/openapi` prints a valid OpenAPI 3.1 YAML document with `/healthz`; operation ids and tags follow the plan (one tag per operation).
- [x] Every component has an interface and a memory (or real) implementation; Deps carries them.
- [x] `check:structure` fails when a `biz` file imports gorm (try once, revert).

## Gates

- [x] The five commands in [HF-2](./plan) *Gates of every API phase*. No tests, DB or server.

## Notes

- Scope changed during the run (coordinator): full dating scope, Go written directly in `apps/api`
  (package `api`), NestJS `apps/api` deleted here; huma stays (code-first). Paths of this ticket
  that say `apps/api-go` / `--filter api-go` were done as `apps/api` / `--filter api`.
- Baseline `migrations/20261031120000_baseline.sql`: all 61 Prisma models (identical to the
  generated part of the Prisma baseline) plus its 5 hand-written CHECKs (ENG-401).
- `internal/enum` (one file per `packages/core` enums file) and `common/apperror/codes.go` (all 133
  `ErrorCode` strings) were generated once from the TypeScript sources; keep them in sync by hand
  until HF-2.6 adds `check:enums`. `codes.go` also has transport codes the HTTP layer needs that
  `packages/core` lacks: `INTERNAL`, `VALIDATION_FAILED`, `BAD_REQUEST`, `UNAUTHENTICATED`,
  `FORBIDDEN`, `METHOD_NOT_ALLOWED`, `NOT_ACCEPTABLE`, `PAYLOAD_TOO_LARGE`,
  `UNSUPPORTED_MEDIA_TYPE` (add them to `ErrorCode` with the client cutover, HF-4).
- `internal/config` reads every variable of `.env.example` except Prisma's `SHADOW_DATABASE_URL`
  (removed). New: `CACHE_DRIVER`, `PUBSUB_DRIVER`, `QUEUE_DRIVER` (memory), `LOG_LEVEL`,
  `OTEL_EXPORTER_OTLP_ENDPOINT`, `OTEL_SERVICE_NAME`. Old names read "for one release" by NestJS
  (`JWT_EXPIRES_IN`, `SMTP_PASS`, `VERIFICATION_MODE`, `CONTACT_BLOCK_PEPPER_V1`) are not read.
  `DATABASE_URL` example is a plain URL (goose); a Prisma `?schema=` is mapped to `search_path`.
  `SPOTIFY_REDIRECT_URI` example now points at `/v1/oauth/spotify/callback`.
- Components added on request: `component/realtime` (coder/websocket hub over pubsub,
  `GET /v1/realtime`, auth by header or `token` query param, rooms via join / leave frames),
  `component/imageproc` and `component/storeverify` (interfaces only; no-op adapters in
  `internal/app/noop.go`, TODO HF-3.1 / HF-3.5). All are in `platform.Deps`.
- Member / admin auth: `middleware.Guards` in Deps; the auth module calls
  `d.Guards.BindMember(validator)`, admin `BindAdmin`. Paged inputs are `first` + `after`.
- Root files changed (outside *Files owned*, on the coordinator's instruction): `package.json`
  (`generate` runs `pnpm --filter api openapi` instead of `schema:generate`; `typecheck:all` drops
  `check:migrations`, `api check:boot`, `api check:dto` and runs the four Go gates; `check:dto`
  removed; `test:api` = `pnpm --filter api test` = `go test ./...`), `.ls-lint.yml` (Go block on
  `apps/api`, NestJS ignores removed), `.gitignore`, `.prettierignore`,
  `packages/repo-skills/tasks.config.json` (no `prisma:generate`), `pnpm-lock.yaml` (NestJS
  dependencies pruned).
- Left broken for later phases (still point at NestJS): `scripts/gen` api targets,
  `scripts/check-migrations.mjs`, `scripts/codegen-core-enums.mjs` (reads `schema.gql`, so web and
  mobile GraphQL codegen in `pnpm generate` fail until HF-4), `scripts/setup.mjs`,
  `scripts/check-strip.mjs` / `strip-terms.mjs`, `scripts/e2e-web`, `.github/workflows/api-image.yml`
  and the NestJS `Dockerfile` (deleted; a Go image is not written), `docker-compose.*`, root
  `CLAUDE.md` and `docs/*` (still describe NestJS; `apps/api/CLAUDE.md` is rewritten for Go).

## Log

- 2026-10-31 todo → in-progress (task/hf-2-1)
- 2026-10-31 in-progress → done (task/hf-2-1): Go API skeleton in apps/api (huma on Gin, every component incl. realtime / imageproc / storeverify, middleware, full config, 61-table goose baseline, enum and error-code mirrors, checkstructure); NestJS apps/api removed, root scripts adapted
