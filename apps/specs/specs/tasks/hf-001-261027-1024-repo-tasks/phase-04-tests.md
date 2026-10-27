---
title: "HF-1.4 Tests: task CLI and board"
id: HF-1.4
kind: phase
plan: HF-1
status: todo
area: test
model: sonnet
brainstorm: no
priority: P1
owner:
branch:
blocked_by: [HF-1.2, HF-1.3]
specs: [ENG-538, ENG-539]
created: 2026-10-27
updated: 2026-10-27
order: 4
---

# HF-1.4 Tests: task CLI and board

Plan: [HF-1](./plan)

## Goal

The task model and CLI have automated tests, so a change to ids, parsing or status rules fails a test before it breaks a board.

## Spec

ENG-538, ENG-539.

## Files owned

- Create: `packages/repo-skills/scripts/task.test.mjs` (Node's built-in `node:test`, no new dependency)
- Modify: `packages/repo-skills/package.json` (`"test": "node --test scripts/"`)

## Steps

1. Run the CLI against a temporary `tasksDir`: point the tests at a copy of the package with a
   test `tasks.config.json` in a temp folder, never at `apps/specs/specs/tasks`.
2. Cover: `parseId` / `formatId` with the configured prefix; `slugify` (Vietnamese diacritics, `đ`);
   `setField` keeps the body byte for byte and quotes titles with `: `; `planStatus` for every mix
   of phase statuses; `new` numbering; `phase` row in `plan.md`; `start` / `status` / `done` fields
   and log lines; `check` errors (bad status, unknown blocker, stray file, duplicate number);
   `renumber` (folder, ids, titles, blockers, body links).
3. Board model: `apps/specs/src/core/tasks.ts` derives the same plan status as the CLI for the same
   files (one shared fixture).
4. Fix what the tests find; note any fix outside these files in *Notes*.

## Acceptance

- [ ] `pnpm --filter @repo/repo-skills test` passes.
- [ ] Every command in `pnpm task --help` has at least one test.

## Gates

- [ ] `pnpm format && pnpm format:check`
- [ ] `pnpm lint:names`

## Notes

## Log
