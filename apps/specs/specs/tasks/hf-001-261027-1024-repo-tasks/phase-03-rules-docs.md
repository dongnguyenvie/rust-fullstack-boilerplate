---
title: HF-1.3 Rules and docs
id: HF-1.3
kind: phase
plan: HF-1
status: done
area: docs
model: haiku
brainstorm: no
priority: P1
owner: Nolan
branch: feat/repo-tasks
blocked_by: [HF-1.1]
specs: [ENG-538, ENG-539]
created: 2026-10-27
updated: 2026-10-27
order: 3
started: 2026-10-27
finished: 2026-10-27
---

# HF-1.3 Rules and docs

Plan: [HF-1](./plan)

## Goal

The rules and docs describe in-repo tasks instead of Linear.

## Spec

ENG-533 (changed), ENG-538, ENG-539 (new).

## Files owned

- Modify: `apps/specs/specs/heart-flint/engineering.md`, `apps/specs/specs/heart-flint/_index.md`, `apps/specs/specs/_index.md`, `CLAUDE.md`, `AGENTS.md`, `docs/workflow.md`, `docs/codebase-summary.md`

## Steps

1. Rules first, then the docs that cite them.

## Acceptance

- [x] No doc tells a worker to use Linear; commit examples cite `HF-12.1`.

## Gates

- [x] `pnpm lint:spec`, `pnpm check:docs`

## Notes

## Log

- 2026-10-27 todo → in-progress (Nolan)
- 2026-10-27 in-progress → done (Nolan): ENG-533, ENG-538, ENG-539, CLAUDE.md, workflow.md, READMEs
