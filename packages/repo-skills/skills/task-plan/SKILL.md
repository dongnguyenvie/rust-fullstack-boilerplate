---
name: task-plan
description: Plan work as an in-repo task (a plan plus worker-sized phases, markdown managed by `pnpm task`) instead of a Linear or GitHub issue. Use when asked to plan, break down, scope or ticket a feature, fix or refactor ("lên plan", "chia task", "tạo ticket", "plan this", "break this down"). Plans only; never implements.
---

# task-plan: turn a request into a plan and worker-sized phases

A **plan** is `<tasksDir>/<p>-NNN-YYMMDD-HHMM-slug/plan.md`, id `ABC-12`; a **phase** is one worker
ticket beside it, `phase-NN-slug.md`, id `ABC-12.1`. Prefix and folder are in
`packages/repo-skills/tasks.config.json` (`pnpm task --help` prints them). Create, move and renumber
only through `pnpm task`; write the bodies by hand. Do not implement anything: the output is task
files, committed, plus a short summary.

**Speed first**: implementation phases run fast checks only (no tests, build, dev server or e2e);
one `test` phase at the end writes and runs all tests, and each bug it finds becomes a fix phase.

## 1. Understand before writing

Read the agent guide (`CLAUDE.md`, `AGENTS.md`), then only what the request touches:

1. The spec sections involved: collect rule IDs; unspecified behaviour becomes a spec phase first.
2. The engineering rules, architecture docs and code the change extends; which generators apply.
3. `pnpm task list --all`: extend an existing plan instead of duplicating it.

Ask the user only what spec, code and docs cannot answer; the rest goes under *Open questions*. When
the request is vague or has several real designs, put 2–3 approaches with trade-offs in *Design* and
pick one (ask for product calls); otherwise go straight to the design.

## 2. Create the plan

```sh
pnpm task new "<title in English>" --priority P1 --specs <rule ids, comma-separated>
```

Fill every template section; the CLI fills *Phases*.

## 3. Split into phases

```sh
pnpm task phase ABC-12 "Spec: CSV export rules" --area spec --model opus --brainstorm yes
pnpm task phase ABC-12 "API: export endpoint" --area api --blocked-by ABC-12.1
pnpm task phase ABC-12 "Web: export button" --area web --blocked-by ABC-12.2
pnpm task phase ABC-12 "Tests: CSV export" --area test --blocked-by ABC-12.2,ABC-12.3
```

- **One worker, one sitting, one area** (`--area`); it passes its gates alone.
- **Disjoint files** for phases that can run in parallel; shared wiring goes in the earliest phase.
- **Order by dependency** (spec → shared code → API → clients → docs) with `--blocked-by`; phases
  without a blocker run in parallel.
- **One `--area test` phase last**, blocked by every implementation phase.
- 2–6 implementation phases; more is two plans.

**Brainstorm** (`--brainstorm yes|no`, default `no`): `yes` only when the worker must choose (no
exact rule, several designs, a new pattern, a risky migration). A decision you can make now goes into
the phase instead.

**Model** (`--model`, default in the config):

| Model | Use for |
|---|---|
| `opus` | Spec writing and gaps, `brainstorm: yes`, cross-module changes, auth, money, live-data migrations, concurrency, hard debugging |
| `sonnet` | The default: generator-driven operations, features and screens, the test phase |
| `haiku` | Mechanical work with exact steps: docs, i18n keys, renames, a pattern copied with no decisions |

Pick the cheapest model that can do the phase from its file alone. Fill every section of each phase
file; exact paths and steps let a cheaper model do it. The test phase lists the behaviours to cover
(rule IDs) and the test commands.

## 4. Check and claim

```sh
pnpm task check
git add <tasksDir> && git commit -m "tasks: plan <title>" -m "ABC-12"
```

Commit the plan alone, before any code, and sync it so the number is claimed. If `pnpm task check`
then reports a duplicate number, run the `renumber` it prints, commit, sync again.

## 5. Report

The plan id and path, the phases (id, area, model, brainstorm, blocked by), what can run in
parallel, the open questions. To implement: `task-coordinate` (whole plan) or `task-run` (one phase).
