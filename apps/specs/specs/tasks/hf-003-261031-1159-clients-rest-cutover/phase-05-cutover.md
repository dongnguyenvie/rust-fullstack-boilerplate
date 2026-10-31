---
title: "HF-3.5 Cutover: NestJS out, apps/api is Go, tooling and docs"
id: HF-3.5
kind: phase
plan: HF-3
status: todo
area: infra
model: sonnet
brainstorm: no
priority: P0
owner:
branch:
blocked_by: [HF-2.2, HF-2.6, HF-3.3, HF-3.4]
specs: []
created: 2026-10-31
updated: "2026-10-31"
order: 5
---

# HF-3.5 Cutover: NestJS out, apps/api is Go, tooling and docs

Plan: [HF-3](./plan)

## Goal

NestJS, Prisma and GraphQL are gone; the Go API lives in `apps/api` (package `api`); every root
script, gate, generator, container, CI file, agent guide and doc describes the Go + REST stack.

## Spec

HF-2.2 engineering rules; ENG-536 (docs cite rules, name only commands that exist), ENG-545.

## Files owned

- Delete: `apps/api` (NestJS), `scripts/check-web-graphql.mjs`, API generators of `scripts/gen`
  that emit NestJS code.
- Move: `git mv apps/api-go apps/api`; package name `api`.
- Modify: root `package.json`, `turbo.json`, `.ls-lint.yml`, `.gitignore`, `docker-compose.*`,
  `Dockerfile`s, `.github/workflows/*`, `scripts/*` (setup, check-generated, check-migrations,
  check-strip terms, e2e-web smoke SQL, gen + `gen:check`), `packages/core` (remove enums /
  constants of removed modules, §2 *Packages*), `packages/repo-skills/tasks.config.json`
  (`fastChecks`, `worktreeSetup`), `CLAUDE.md`, `AGENTS.md`, `apps/*/CLAUDE.md`, `SUMMARY.md`,
  `README.md`, `docs/*.md` (`api-architecture.md` rewritten for Go, `docs/new-project.md` updated).

## Steps

1. Delete NestJS `apps/api`; move `apps/api-go` to `apps/api`; fix paths inside (`openapi.yaml`,
   mailer templates export path, the `orval.config.ts` inputs).
2. Root scripts: `generate` = core build, email build + Go template export, `api openapi`, web and
   mobile `api:generate`; `typecheck:all` = the Go gates (format:check, lint, typecheck,
   check:structure) + web and mobile gates + `check:generated` + `check:i18n` + email check-types;
   drop `check:dto`, `check:graphql` (replaced by the apps' `check:api`), Prisma steps. `check:migrations` checks goose files.
3. `pnpm gen`: replace the API targets with Go scaffolds (`api:module` writes `module/<x>/` with the
   layer folders and appends `internal/app/modules.go`; `api:operation` adds a biz + transport
   pair); keep web / mobile targets; fix `gen:check` samples.
4. Containers / CI: Go multi-stage Dockerfile (distroless), compose service for the API, CI builds
   the Go image.
5. Docs and guides: rewrite the API rows and rules in `CLAUDE.md` (port, gates, generator), new
   `apps/api/CLAUDE.md` for Go, `docs/api-architecture.md`, `docs/codebase-summary.md`,
   `docs/workflow.md` commands. `tasks.config.json` `fastChecks` names the Go gates.

## Acceptance

- [ ] `git grep -n -i "nestjs\|prisma\|graphql\|apollo\|bullmq"` hits only withdrawn spec stubs
      and history docs.

## Gates

- [ ] `pnpm install`, `pnpm generate`, `pnpm typecheck:all`, `pnpm lint:names`, `pnpm lint:spec`,
      `pnpm check:docs`, `pnpm format:check`, `pnpm task check`. No tests, build or dev server.

## Notes

## Log
