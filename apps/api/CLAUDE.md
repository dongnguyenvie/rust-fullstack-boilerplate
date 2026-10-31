# apps/api

Go REST API: Gin + huma v2 (OpenAPI 3.1), GORM + Postgres, goose migrations, port 7001. Layout,
how to add a module or a driver, commands: `README.md`. Binding design until the engineering rules
are rewritten for Go (HF-2.2): plan HF-2 *Design* (`apps/specs/specs/tasks/hf-002-*/plan.md`).

## Rules that matter most

1. Layers (`pnpm --filter api check:structure`): `biz` never imports gin, huma, gorm or
   `transport`; `storage` and `transport` never import each other; another module only through
   `module/<other>/port`; `component/*` never imports `module/*`.
2. A consumer declares the interface it needs in its own `biz`; `internal/app` wires the provider
   (a no-op in `internal/app/noop.go` with `TODO(HF-x.y)` until it is merged).
3. `internal/app/modules.go` is the one module list; a module phase appends one line.
4. Operations: camelCase `operationId`, one tag, kebab-case paths under `/v1`; staff operations
   start with `admin`, live under `/v1/admin/` with an `admin-<module>` tag (checked at registration).
5. Errors: `apperror.New(status, code, message)` with a code of `common/apperror/codes.go`, the
   strings of `packages/core` `ErrorCode`; responses are `application/problem+json` with `code`.
6. Enums a client needs live in `packages/core`; `internal/enum` mirrors them with the same strings.
7. Schema changes are new goose files in `migrations/` (`pnpm --filter api db:new <module>_<what> sql`);
   never edit an applied one. Table and column names stay snake_case.
8. Env vars go through `internal/config` and `.env.example`.
9. Libraries at their latest stable version, exact in `go.mod`.

## Gates

```sh
pnpm --filter api format:check
pnpm --filter api lint
pnpm --filter api typecheck
pnpm --filter api check:structure
pnpm lint:names
```
