---
title: "HF-4.4 Cutover: gates, generators, containers without NestJS"
id: HF-4.4
kind: phase
plan: HF-4
status: in-progress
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

## Log

- 2026-10-31 todo → in-progress (task/hf-4-4)
