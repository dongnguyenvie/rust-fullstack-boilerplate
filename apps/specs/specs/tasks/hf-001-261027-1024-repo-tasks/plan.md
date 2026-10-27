---
title: HF-1 In-repo tasks and kanban
id: HF-1
kind: plan
priority: P1
owner:
specs: [ENG-538, ENG-539]
created: 2026-10-27
order: 1
---

# HF-1 In-repo tasks and kanban

## Overview

Plan and track work as markdown in the repo instead of Linear or GitHub issues: a plan folder per
piece of work, one phase file per worker ticket, a `pnpm task` CLI to create and move them, agent
skills to plan and run them, and a kanban at `/tasks` in the spec hub. Written project-neutral so the
package can be carried into the next project from this repo as a template.

## Spec

- [ENG-538](/specs/heart-flint/engineering#workflow) tasks in the repo: layout, fields, statuses, CLI only.
- [ENG-539](/specs/heart-flint/engineering#workflow) task numbers across workers, config, skills.
- [ENG-533](/specs/heart-flint/engineering#workflow) commits cite the task id (`HF-12.1`).

## Design

- **Ids**: number first, then a timestamp, then a slug (`hf-012-261027-1430-slug`). The number is
  short for commits; the timestamp keeps folder names unique across machines. Sequential numbers
  alone collide when two workers plan at once; timestamps alone are too long to cite.
- **No aggregated board file**: every status change would touch one shared file and conflict on
  every `worker-sync.sh`. State stays in each phase file; boards are computed.
- **Package** `packages/repo-skills` (committed) because `.claude/` and `.agents/` are gitignored;
  `pnpm skills:link` symlinks the skills into both.
- **Project-neutral**: prefix, folder, areas and models in `tasks.config.json`; skills read the
  workflow from `CLAUDE.md` instead of naming Heart Flint commands.
- **Board** in the existing spec hub (no new app): tasks are corpus files with `kind: plan|phase`;
  dev-only drag and drop runs the CLI through a vite middleware, so there is one code path.

## Phases

Each phase is one worker ticket. Implementation phases first, one `test` phase last, blocked by all
of them. Statuses live in the phase files; the board is `pnpm task list` or `/tasks` in
the spec hub.

| Phase | Title | Area | Model | Brainstorm | Blocked by |
|---|---|---|---|---|---|
| [HF-1.1](./phase-01-task-cli) | Task CLI, templates and skills | infra | opus | yes | — |
| [HF-1.2](./phase-02-kanban) | Kanban board in the spec hub | web | sonnet | no | HF-1.1 |
| [HF-1.3](./phase-03-rules-docs) | Rules and docs | docs | haiku | no | HF-1.1 |
| [HF-1.4](./phase-04-tests) | Tests: task CLI and board | test | sonnet | no | HF-1.2, HF-1.3 |
<!-- phases:end -->

## Success criteria

- [x] `pnpm task new / phase / start / done / list / check / renumber` work and `check` passes (ENG-538).
- [x] A duplicate number is caught by `worker-sync.sh` before the push (ENG-539).
- [x] `/tasks` shows every open phase by status; dragging a card in dev moves it.
- [x] `task-plan` and `task-run` are linked into `.claude/skills` and `.agents/skills`.
- [ ] HF-1.4: tests for the CLI and the board model.

## Out of scope

- Importing old Linear tickets (`NOL-n`); existing citations stay as they are.
- Editing task bodies from the board; the board moves status only.
- A hosted board with writes (the built hub has no server).

## Open questions

- Should `pnpm task new` claim its number by syncing itself, instead of the planner committing and
  syncing by hand?
