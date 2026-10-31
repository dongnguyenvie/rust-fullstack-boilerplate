---
title: "HF-4.5 Docs: the Go boilerplate standard"
id: HF-4.5
kind: phase
plan: HF-4
status: in-progress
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

- [ ] Every command named in a doc exists; every rule cited exists (`pnpm check:docs`, `pnpm lint:spec`).

## Gates

- [ ] `pnpm check:docs`, `pnpm lint:spec`, `pnpm format:check`.

## Notes

- From HF-2.2 (coordinator): root `CLAUDE.md` rules 2, 4, 7, 8 and `docs/` still name NestJS commands (`check:dto`, `db:migrate -- --name`, `users/user-data.registry.ts`).

## Log

- 2026-10-31 todo → in-progress (task/hf-4-5)
