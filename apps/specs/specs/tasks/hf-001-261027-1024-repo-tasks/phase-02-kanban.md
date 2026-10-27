---
title: HF-1.2 Kanban board in the spec hub
id: HF-1.2
kind: phase
plan: HF-1
status: done
area: web
model: sonnet
brainstorm: no
priority: P1
owner: Nolan
branch: feat/repo-tasks
blocked_by: [HF-1.1]
specs: [ENG-538, ENG-539]
created: 2026-10-27
updated: 2026-10-27
order: 2
started: 2026-10-27
finished: 2026-10-27
---

# HF-1.2 Kanban board in the spec hub

Plan: [HF-1](./plan)

## Goal

`/tasks` in the spec hub shows the board; in dev a phase card can be dragged to another status.

## Spec

ENG-538.

## Files owned

- Create: `apps/specs/src/core/tasks.ts`, `apps/specs/src/pages/tasks-page.tsx`, `apps/specs/specs/tasks/_index.md`
- Modify: `apps/specs/src/app.tsx`, `apps/specs/src/core/{corpus,spec-types,tree}.ts`, `apps/specs/src/pages/specs-index-page.tsx`, `apps/specs/vite.config.ts`, `apps/specs/README.md`

## Steps

1. Frontmatter on the corpus, task model, board page, nav, dev middleware calling `pnpm task status`.

## Acceptance

- [x] Board renders HF-1; filters in the URL; drag moves a phase and the file changes.

## Gates

- [x] `pnpm --filter @repo/specs check-types`, `pnpm --filter @repo/specs lint`

## Notes

## Log

- 2026-10-27 todo → in-progress (Nolan)
- 2026-10-27 in-progress → done (Nolan): /tasks board, dev drag-and-drop through pnpm task status
