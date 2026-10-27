---
title: "HF-1.1 Task CLI, templates and skills"
id: HF-1.1
kind: phase
plan: HF-1
status: done
area: infra
model: opus
brainstorm: yes
priority: P1
owner: Nolan
branch: feat/repo-tasks
blocked_by: []
specs: [ENG-538, ENG-539]
created: 2026-10-27
updated: 2026-10-27
order: 1
started: 2026-10-27
finished: 2026-10-27
---

# HF-1.1 Task CLI, templates and skills

Plan: [HF-1](./plan)

## Goal

`pnpm task` and the two skills exist; a plan can be created, split, worked and closed from the terminal.

## Spec

ENG-538, ENG-539.

## Brainstorm

- **Id**: sequential `HF-n` (short, collides across machines) vs timestamp (unique, long) vs both.
  Chosen: number first, then timestamp, then slug (user's call); collisions caught at sync.
- **Board state**: one generated board file (simple to read, conflicts on every sync) vs state per
  phase file with computed boards. Chosen: per phase file.
- **Skills location**: `.claude/skills` (gitignored here) vs a committed package linked in. Chosen:
  `packages/repo-skills` + `pnpm skills:link`.

## Files owned

- Create: `packages/repo-skills/**`
- Modify: root `package.json` (scripts), `scripts/worker-sync.sh`, `scripts/setup.mjs`, `.ls-lint.yml`, `pnpm-lock.yaml`

## Steps

1. Model, CLI, templates, skills, link script; wire the root scripts and the sync check.

## Acceptance

- [x] Smoke run: new, phase, start, done, list, check, duplicate detection, renumber, another prefix.

## Gates

- [x] `pnpm format && pnpm format:check`, `pnpm lint:names`

## Notes

## Log

- 2026-10-27 todo → in-progress (Nolan)
- 2026-10-27 in-progress → done (Nolan): task.mjs, tasks.config.json, templates, task-plan / task-run skills, skills:link
