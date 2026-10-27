---
name: task-plan
description: Plan work in this repo as an in-repo task (a plan plus worker-sized phases, markdown files managed by `pnpm task`) instead of a Linear or GitHub issue. Use when asked to plan, break down, scope or ticket a feature, fix or refactor ("lên plan", "chia task", "tạo ticket", "plan this", "break this down"). Plans only; never implements.
---

# task-plan: turn a request into a plan and worker-sized phases

A **plan** is `<tasksDir>/<p>-NNN-YYMMDD-HHMM-slug/plan.md`, id `ABC-12`. A **phase** is one worker
ticket in the same folder, `phase-NN-slug.md`, id `ABC-12.1`. `ABC` stands for the project prefix and
`<tasksDir>` for the folder, both in `packages/repo-skills/tasks.config.json`; `pnpm task --help`
prints them. Create, move and renumber tasks only through `pnpm task`; write the bodies by hand.

Do not implement anything. The output is task files, committed, plus a short summary.

**Speed first.** The goal is to ship the implementation fast; tests come after. Implementation
phases run only the fast checks (format, lint, typecheck, structure gates): no test runs, no build,
no dev server, no e2e. All test writing and running is one `test` phase at the end of the plan, and
the bugs it finds become fix phases.

## 1. Understand before writing

The project's agent guide (`CLAUDE.md`, `AGENTS.md`) names its spec, engineering rules, workflow,
generators, gates and sync command. Read it first, then only what the request touches:

1. The product scope and the spec sections of the modules involved: collect the rule IDs this work
   implements. Behaviour the spec does not describe yet becomes a spec phase first (spec first).
2. The engineering rules the change touches (API naming, errors, shared enums, migrations, i18n).
3. The architecture doc of each app touched and the code the change extends. Note which generators
   cover the building blocks: the phases run them instead of hand-writing.
4. `pnpm task list --all`: is there a plan for this already? Extend it instead of duplicating.

Ask the user only what the spec, code and docs cannot answer (product decisions, scope cuts).
Record the rest under *Open questions* in the plan.

**Brainstorm the plan or skip it.** When the request is vague or has several real designs (new
module, new data model, cross-app flow, product trade-off), put 2–3 approaches with trade-offs in
*Design* and pick one (ask the user when it is a product call). When the rules are exact and the
work follows an existing pattern, go straight to the design.

## 2. Create the plan

```sh
pnpm task new "<title in English>" --priority P1 --specs <rule ids, comma-separated>
```

Fill `plan.md`: *Overview* (2–3 sentences), *Spec* (rule links), *Design* (modules, models,
operations, screens, generators to run; link the docs, do not repeat them), *Success criteria*
(observable, citing rule IDs), *Out of scope*, *Open questions*. The CLI fills the *Phases* table.

## 3. Split into phases

```sh
pnpm task phase ABC-12 "Spec: match expiry rules" --area spec --model opus --brainstorm yes
pnpm task phase ABC-12 "API: expire matches job" --area api --blocked-by ABC-12.1
pnpm task phase ABC-12 "Web: expiry countdown" --area web --blocked-by ABC-12.2
pnpm task phase ABC-12 "Mobile: expiry countdown" --area mobile --blocked-by ABC-12.2
pnpm task phase ABC-12 "Tests: match expiry" --area test --blocked-by ABC-12.3,ABC-12.4
```

How to cut:

- **One worker, one sitting, one area.** A phase touches one app (`--area`), passes its gates on its
  own and can be synced alone. Several areas → several phases.
- **Disjoint files.** Two phases that can run in parallel never edit the same file. Shared wiring
  (shared packages, module registries, root config) goes in the earliest phase that needs it.
- **Order by dependency, not by app.** Spec → shared enums and constants → API schema and operations
  → generated clients and their consumers (web, mobile) → docs. Express it with `--blocked-by`;
  phases without a blocker run in parallel.
- **Implement everything, then one test phase.** Implementation phases write and run no tests. The
  plan ends with exactly one `--area test` phase blocked by every implementation phase; it writes
  and runs the tests for the whole plan. A bug it finds in implementation code is not fixed there:
  `pnpm task fix` turns it into a fix phase (fast checks only) and blocks the test phase on it;
  the test phase then reruns only what failed. Faster and cheaper than a test pass per phase.
- Keep it small: 2–6 implementation phases plus the test phase. More than that is two plans.

**Brainstorm or skip, per phase** (`--brainstorm yes|no`, default `no`). `yes` when the worker must
choose: no exact rule yet, two or more reasonable designs, a new pattern, a risky migration or a
concurrency question; the worker writes options and a decision in the phase's *Brainstorm* section
before coding. `no` when the steps are decided: generator-driven work, an existing pattern applied to
a new module, UI over an operation that exists. Most phases are `no`: a decision the planner can make
now goes into the phase instead of a brainstorm.

**Model per phase** (`--model`, default from the config, `sonnet`); the coordinator starts the
worker on it:

| Model | Use for |
|---|---|
| `opus` | Spec writing and spec gaps, `brainstorm: yes` phases, cross-module changes, auth, money, migrations on live data, realtime and concurrency, hard debugging |
| `sonnet` | The default: generator-driven API operations, web and mobile features and screens, the test phase |
| `haiku` | Mechanical work with exact steps: docs, i18n keys, renames, an existing pattern copied with no decisions |

Pick the cheapest model that can do the phase from its file alone. If a phase needs `opus` for one
decision only, make that decision in the plan and give the phase `sonnet`.

Fill each phase file: *Goal*, *Spec* (IDs it implements or adds), *Brainstorm* (delete it when
`brainstorm: no`; when `yes`, name the question to settle), *Files owned* (exact paths to create and
modify; the worker stays inside them), *Steps* (generator commands first, then hand edits),
*Acceptance* (checkable), *Gates* (the project's fast checks for that area, never tests). Write it
so a worker with no chat history can do it from the file alone: the more exact the steps, the cheaper
the model. The test phase lists the behaviours to cover (rule IDs) and the test commands.

## 4. Check and claim

```sh
pnpm task check
pnpm task list --plan ABC-12
git add <tasksDir> && git commit -m "tasks: plan <title>" -m "ABC-12"
```

Commit the plan on its own, before any code, and sync it (the project's sync command) so the number
is claimed on the integration branch. If two plans end up with one number, `pnpm task check` prints
the `pnpm task renumber …` to run for the later one; commit and sync again.

## 5. Report

Reply with the plan id and path, the phases (id, area, model, brainstorm, blocked by), which phases
can run in parallel, and the open questions. To implement it, the `task-coordinate` skill hands the
phases to workers wave by wave; one phase alone is `task-run`. The board is `pnpm task list`, or `/tasks` in the spec
hub.
