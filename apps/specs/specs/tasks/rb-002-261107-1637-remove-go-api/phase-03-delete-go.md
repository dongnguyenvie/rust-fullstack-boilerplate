---
title: "RB-2.3 Delete apps/api and every Go script, gate, config and CI line"
id: RB-2.3
kind: phase
plan: RB-2
status: blocked
area: infra
model: sonnet
brainstorm: no
priority: P1
owner:
branch:
blocked_by: [RB-2.1, RB-2.2]
specs: []
created: 2026-11-07
updated: "2026-11-07"
order: 3
---

# RB-2.3 Delete apps/api and every Go script, gate, config and CI line

Plan: [RB-2](./plan)

## Goal

`apps/api` is gone, and so is every Go line: root scripts (`check:go`, `gates:api`, `test:api`, `check:migrations`, Go parts of `generate` and `typecheck:all`), `tasks.config.json` (`api` area, Go toolchain line), `.ls-lint.yml` Go block, `scripts/gen` `api:*` targets, `packages/email` `export:go`, `.github/workflows/api-image.yml` (now builds the Rust image), `docker-compose.*` (api/worker services run the Rust bins), `scripts/strip-terms.mjs`; `git grep -nE '\\bgo (run|build|test)|go\\.mod|apps/api\\b'` prints nothing.

## Spec

RB-1.2 Rust rules; plan RB-2 *Spec*. Waits for the port plans (plan *Overview*).

## Files owned

- Delete: `apps/api/**`.
- Modify: every file the grep lists outside `apps/specs/specs/tasks/`.

## Steps

1. Written in full when the port plans are done (`pnpm task set` / edit before dispatch): the coordinator re-reads the repo then, since paths and scripts will have moved.

## Acceptance

- [ ] The *Goal* holds.

## Gates

- [ ] `pnpm typecheck:all`, the gates of the areas touched, `pnpm format:check`.

## Notes

## Log

- 2026-11-07 todo → blocked: waits for RB-1 and the module-port plans
