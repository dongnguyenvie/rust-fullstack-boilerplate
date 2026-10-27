---
title: Tasks
description: Plans and their phases (worker tickets) as markdown files, managed by `pnpm task`; the board is /tasks.
order: 900
---

# Tasks

Work is planned and tracked here, in the repo, instead of in an issue tracker (ENG-538). The
board is the [Tasks page](/tasks); the terminal board is `pnpm task list`.

## Layout

```
tasks/
  hf-012-261027-1430-match-expiry/   a plan: number, created YYMMDD-HHMM, slug
    plan.md                          HF-12    overview, spec rules, design, phase list
    phase-01-api-schema.md           HF-12.1  one worker ticket
    phase-02-web-countdown.md        HF-12.2
```

The number comes first so folders sort by it; the timestamp keeps two folders from ever having the
same name, even when two workers create a plan at the same time (ENG-539).

## Fields

| Field | In | Values |
|---|---|---|
| `id`, `title` | plan, phase | `HF-12` / `HF-12.1`; the title starts with the id |
| `status` | phase (a plan without phases) | `todo`, `in-progress`, `review`, `blocked`, `done`, `cancelled`. A plan with phases has no status of its own: it is derived from them |
| `area` | phase | `api`, `web`, `mobile`, `core`, `email`, `spec`, `docs`, `infra`, `test` |
| `model` | phase | `opus`, `sonnet`, `haiku`: the model the worker runs on |
| `brainstorm` | phase | `yes`: the worker writes options and a decision before coding; `no`: steps are decided |
| `priority` | plan, phase | `P0`..`P3` |
| `owner`, `branch` | phase | set by `pnpm task start` |
| `blocked_by` | phase | ids that must be done first |
| `fixes` | fix phase | the test phase that found the bug (`pnpm task fix`) |
| `specs` | plan, phase | rule IDs implemented (`MAT-61`) |

Each phase ends with a `## Log` that `pnpm task` appends to on every status change.

## Commands

`pnpm task --help` lists them: `new`, `phase`, `fix`, `list`, `show`, `start`, `status`, `done`,
`set`, `check`, `renumber`.

Implementation phases run only fast checks; the plan's last phase (`area: test`) writes and runs
the tests, and turns each bug it finds into a fix phase with `pnpm task fix`. Agents use the `task-plan`, `task-run` and `task-coordinate` skills (`packages/repo-skills`,
linked by `pnpm skills:link`).
