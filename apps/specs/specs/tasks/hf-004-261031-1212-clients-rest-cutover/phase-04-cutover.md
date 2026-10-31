---
title: "HF-4.4 Cutover: gates, generators, containers without NestJS"
id: HF-4.4
kind: phase
plan: HF-4
status: done
area: infra
model: opus
brainstorm: no
priority: P0
owner: task/hf-4-4
branch: plan/hf-2
blocked_by: [HF-4.1, HF-4.2, HF-4.3]
specs: []
created: 2026-10-31
updated: "2026-10-31"
order: 4
started: "2026-10-31"
finished: "2026-10-31"
---

# HF-4.4 Cutover: gates, generators, containers without NestJS

Plan: [HF-4](./plan)

## Goal

Every root script, gate, generator, container and CI file works for the Go API and the REST
clients; nothing names NestJS, Prisma, GraphQL or BullMQ.

## Spec

HF-2.2 rules (ENG-510 generators, ENG-532 gates, ENG-545 generated code).

## Files owned

- Modify / delete: root `package.json`, `turbo.json`, `.ls-lint.yml`, `.gitignore`,
  `docker-compose.*`, `Dockerfile`s, `.github/workflows/*`, `scripts/**` (setup, check-generated,
  check-migrations, check-strip terms, `check-web-graphql.mjs` out, e2e-web smoke SQL, gen),
  `packages/repo-skills/tasks.config.json` (`fastChecks`, `worktreeSetup`), `pnpm-lock.yaml`.

## Steps

1. Root scripts: `generate` = core + email builds, email Go template export, `api openapi`, web and
   mobile `api:generate`; `typecheck:all` = Go gates (format:check, lint, typecheck,
   check:structure, check:openapi, check:enums, check:user-data, check:migrations) + web gates +
   mobile gates + `check:api:*` + `check:generated` + `check:i18n` + email check-types;
   `test:api` = `go test -race ./...`; `verify` updated. Drop `check:dto`, `check:graphql`.
2. `pnpm gen`: Go targets replacing the NestJS ones: `api:module <name>` (module folder with
   `module.go`, `model`, `biz`, `storage`, `transport/http`, appended to `internal/app/modules.go`),
   `api:operation <module> <name>` (biz use case + huma operation pair), `api:job <module> <name>`,
   `api:event <module> <name>`, `api:component <name> <driver>` (interface + driver + shared test
   suite stub), `api:migration <module> <what>`; keep web / mobile targets, switch their API
   samples from GraphQL documents to generated hooks; `gen:check` samples green.
3. Containers / CI: Go multi-stage Dockerfile (distroless, `cmd/api`, `cmd/worker`), compose
   service, CI builds the Go image; `scripts/setup.mjs` runs goose and the Go seed.
4. `tasks.config.json`: `fastChecks` names the Go gates and `check:api:*`; `worktreeSetup` adds
   `pnpm generate` steps that work without a DB.

## Acceptance

- [ ] `git grep -n -i "nestjs\|prisma\|graphql\|apollo\|bullmq"` outside the spec stubs and the
      HF task files returns nothing.

## Gates

- [ ] `pnpm install`, `pnpm generate`, `pnpm typecheck:all`, `pnpm gen:check`, `pnpm lint:names`,
      `pnpm format:check`, `pnpm task check`. No tests, build or dev server.

## Notes

- From HF-2.1 / HF-2.2 (coordinator): `scripts/worker-sync.sh` still runs the Prisma `check:migrations` (ENG-550); web builds need `openapi.yaml`, so a clean-checkout host (Cloudflare Pages) needs Go or a prebuilt contract (ENG-545); `scripts/codegen-core-enums.mjs` reads `schema.gql`; `scripts/setup.mjs`, `check-strip`, `e2e-web`, the API image workflow, Dockerfile and compose still point at NestJS (HF-2.1 Notes).
- HF-4.4 (worker): root dotfiles outside the owned list were edited too, being the same tooling: `.npmrc` (Prisma hoist out), `.gitattributes`, `.prettierignore` (Orval output paths), `pnpm-workspace.yaml` (`@prisma/engines`, `prisma`, `@apollo/protobufjs` out of the build lists; `check:lockfile` still passes).
- Left for HF-4.5 (docs) and owners, the Acceptance grep still hits: `README.md`, `CLAUDE.md` (rule 4 `pnpm check:dto`, "codegen documents"), `SUMMARY.md`, `docs/*.md` (`check:dto`, `check:boot`, `check:graphql`, `web:graphql`, Prisma), `packages/core/README.md` and `packages/core/src/**` comments, `packages/repo-skills/IMPROVEMENTS.md` (history), `packages/eslint-config/nest.js` + its `./nest-js` export and README line, `packages/jest-config/src/nest.ts` (dead NestJS configs), Go comments in `apps/api/**` that cite the NestJS behaviour reference (module code is HF-4.7 / module owners), `apps/api/migrations/20261031120000_baseline.sql` header (applied: never edit, ENG-400).
- `.env.deploy.example` keeps `DATABASE_URL=…?schema=public`: goose (compose `migrate` service) passes the URL to pgx as is; drop the `?schema=` there (not owned).
- Docs to rewrite for the new generators (HF-4.5): Go targets `api:module|operation|job|event|component|migration` with the `// gen:operations` / `// gen:jobs` markers; `api:service`, `api:port`, `web:graphql`, `mobile:graphql` are gone; `web:composable` / `mobile:hook --operation <operationId>` read `apps/api/openapi.yaml` and add the tag to `orval.config.ts`; `core:enum` writes the Go mirror in `internal/enum`. Root scripts: `check:go` (all Go gates), `check:api:mobile`, `check:migrations` now the Go one; `check:graphql`, `check:dto` gone.
- Merged plan/hf-2 (HF-2.7, HF-3.9, HF-4.8): HF-4.8 left `admin.users.detail.onBanList` twice in both web locale files (the first one shadowed); removed the dead copy so the generators' locale edits (and `gen:check`) work.
- Coordinator (from HF-2.12, empty `component/mailer/templates/gen` in a fresh worktree → mail sends 500): covered. `pnpm generate` = core build, email build, `@repo/email export:go`, `api openapi`, web and mobile `api:generate` (no DB); `worktreeSetup` is `pnpm install --prefer-offline` + `pnpm generate`; `scripts/setup.mjs` and `gen:check` run `pnpm generate`; the Dockerfile renders the templates in its `email` stage.
- `pnpm e2e:web` (HF-4.6) now needs `psql` on the PATH and the API env exported (the Go API reads no `.env`); TOTP is computed in the script.

## Log

- 2026-10-31 todo → in-progress (task/hf-4-4)
- 2026-10-31 in-progress → done (task/hf-4-4): Root scripts on Go + Orval (generate, check:go, check:api:mobile, typecheck:all, test:api), Go generators api:module|operation|job|event|component|migration, client hooks over openapi.yaml, gen:check green; Go Dockerfile, compose migrate/api/worker, image workflow, setup on goose + Go seed, e2e smoke on problem+json/psql; Prisma/GraphQL scripts removed
