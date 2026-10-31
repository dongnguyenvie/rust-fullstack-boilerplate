---
title: "HF-4.5 Docs: the Go boilerplate standard"
id: HF-4.5
kind: phase
plan: HF-4
status: done
area: docs
model: sonnet
brainstorm: no
priority: P0
owner: task/hf-4-5
branch: plan/hf-2
blocked_by: [HF-4.4, HF-2.2]
specs: []
created: 2026-10-31
updated: "2026-10-31"
order: 5
started: "2026-10-31"
finished: "2026-10-31"
---

# HF-4.5 Docs: the Go boilerplate standard

Plan: [HF-4](./plan)

## Goal

The agent guides and docs describe the Go + REST stack precisely, cite rule IDs, name only commands
that exist (ENG-536), and `docs/new-project.md` lets a later product fork this repo and strip the
dating modules on the Go stack.

## Spec

ENG-536; HF-2.2 rules.

## Files owned

- Modify: `CLAUDE.md`, `AGENTS.md`, `apps/api/CLAUDE.md` (new, Go), `apps/web/CLAUDE.md`,
  `apps/mobile/CLAUDE.md`, `SUMMARY.md`, `README.md`, `apps/api/README.md`, `docs/*.md`
  (`api-architecture.md` rewritten: layout, layers, components and drivers with a "add a Redis
  driver" walkthrough, operations, errors, pages, realtime, jobs, migrations, checks, generators;
  `web-architecture.md` / `mobile-architecture.md` data layer = Orval; `codebase-summary.md`,
  `workflow.md`, `new-project.md` rewritten for Go: the keep / adapt / remove tables by Go module,
  the strip steps with `pnpm gen` and the Go checks), package READMEs.

## Steps

1. Root `CLAUDE.md`: apps table (Go API, port, read list), rules 2, 4, 7, 8, 9, 11 rewritten for
   Go (generators, REST contract + `check:openapi`, goose, user-data registry, `pnpm generate`,
   gates).
2. `apps/api/CLAUDE.md`: how to work in the Go API (layout, adding a module / operation / job /
   component driver, gates), rule IDs.
3. Docs as listed; worked examples use a real module (`matches`).
4. `pnpm check:docs` and fix every anchor.

## Acceptance

- [x] Every command named in a doc exists; every rule cited exists (`pnpm check:docs`, `pnpm lint:spec`).

## Gates

- [x] `pnpm check:docs`, `pnpm lint:spec`, `pnpm format:check`.

## Notes

- From HF-2.2 (coordinator): root `CLAUDE.md` rules 2, 4, 7, 8 and `docs/` still name NestJS commands (`check:dto`, `db:migrate -- --name`, `users/user-data.registry.ts`).

- Leftover NestJS / Prisma / GraphQL / BullMQ names outside the spec and task files, all migration history or compatibility (the coordinator's grep): `CLAUDE.md` and `apps/api/README.md` (one line each: the API moved from NestJS + GraphQL); `docs/new-project.md` (the baseline header's NestJS-era origin); Go comments that explain a compatibility: `common/ids/ids.go` (Prisma-style uuid v7), `common/paging/paging.go` (the former GraphQL pageInfo), `component/crypto/crypto.go` and `component/hasher/argon2id/argon2id.go` (ciphertext and hash formats of the previous API), `component/queue/queue.go` (replaces BullMQ), `component/realtime/realtime.go`; `internal/app/deps.go` and `apps/api/.env.example` (a Prisma-style `?schema=x` DATABASE_URL still accepted); `module/realtime/transport/http/http.go` (a runtime string of the OpenAPI description, left so the contract is unchanged); `apps/api/migrations/20261031120000_baseline.sql` header and CHECK comment (an applied migration, never edited: ENG-400, `check:migrations`).
- Not touched, needs an owner: `packages/eslint-config/nest.js` (`nestJsConfig`, export `./nest-js`) and `packages/jest-config/src/nest.ts` (`nestConfig`, export `./nest`) are dead configs; only their comments were corrected, deleting them is a code change. `packages/repo-skills/IMPROVEMENTS.md` is history (not edited).
- Found while writing: `matches` (and every hand-written module) has no `// gen:operations` / `// gen:jobs` marker, so `pnpm gen api:operation matches ...` stops; the docs say to add the marker first. `pnpm check:docs` only checks `](path:line)` anchors (0 here), so commands and rule IDs in the docs were checked with a script against `package.json` scripts and `engineering.md`. The mobile `check:api` does not check core-enum imports although ENG-230 says so.
- `docs/new-project.md` was rewritten for the Go stack (keep / adapt / remove by Go module, components, tables, steps with `pnpm gen` and `pnpm check:go`, 13 pitfalls); `docs/api-architecture.md` too (with the Redis driver walkthrough and the `matches` example).

## Log

- 2026-10-31 todo → in-progress (task/hf-4-5)
- 2026-10-31 in-progress → done (task/hf-4-5): Docs rewritten for the Go stack: CLAUDE.md rules, apps/api/CLAUDE.md, README, SUMMARY, docs/* (api-architecture with Redis driver walkthrough, new-project keep/adapt/remove by Go module, web/mobile data layer = Orval), package READMEs and comment-only cleanups; check:docs, lint:spec, format:check, check:go green
