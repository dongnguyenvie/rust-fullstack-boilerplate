---
name: task-run
description: Work an in-repo task (ABC-12.1, managed by `pnpm task`) — pick it up, brainstorm or skip, follow its phase file, keep status and log current, commit with its id, close it, sync. Also for the board, status changes and moving tasks. Use when asked to do, continue, finish, block or check a task or ticket ("làm task", "nhận task", "xong task", "task nào đang mở", "kanban", "what's next").
---

# task-run: one phase from pick-up to sync

The phase file is the ticket, its frontmatter the state, its `## Log` the history. Change state only
through `pnpm task`; edit the body by hand (notes, ticked boxes). `ABC` is the project prefix
(`pnpm task --help` prints it). The project's agent guide (`CLAUDE.md`, `AGENTS.md`) has the
workflow, gates, commit format and sync command this skill refers to.

## Find work

```sh
pnpm task list                        # open plans and phases
pnpm task list --status todo --area api
pnpm task show ABC-12.1               # the ticket
```

A phase is ready when every `blocked_by` phase is done. Without a task id from the user, take the
highest-priority ready `todo` phase and say which one.

## Start

Bring the branch up to date as the agent guide says, then:

```sh
pnpm task start ABC-12.1              # in-progress, owner, branch, started, log line
```

Read the whole phase file and its plan (`./plan.md`). `model` is what the phase should run on: a
coordinator starts the worker on it; if you are on a smaller model than an `opus` phase asks for, say
so before starting. *Files owned* is your boundary: a change outside it is either shared wiring kept
minimal and additive, or a note in *Notes* for the planner, never a silent edit.

## Brainstorm or skip

`brainstorm: yes`: before any code, fill *Brainstorm* with 2–3 options, their trade-offs, the choice
and why (a few lines each). Ask the user only when the choice is a product decision; otherwise decide
and go on. `brainstorm: no`: skip it, the steps are decided.

## Do

Follow the project workflow (spec first, generators first) and the phase *Steps*. Tick *Acceptance*
and *Gates* as they pass; put decisions and surprises in *Notes*.

No tests in an implementation phase: they belong to the plan's `test` phase. In the `test` phase,
write and run the tests it lists for the whole plan, fix what they find, and note fixes outside the
plan's files in *Notes*.

Commits use the project format with the task id on its own line, and carry the phase file with the
code it describes, so state and code move together:

```
api(matches): expire matches after 24h

ABC-12.1
```

## Block or hand back

```sh
pnpm task status ABC-12.1 blocked --note "needs the expiry rule decided: who sees an expired match"
pnpm task status ABC-12.1 review --note "done, the migration needs a look"
```

Commit and sync the change, then tell the user what is needed.

## Finish

1. The phase *Gates* pass, and `pnpm task check` passes.
2. `pnpm task done ABC-12.1 --note "<one line: what shipped>"`
3. Commit the phase file (alone or with the last code commit), then sync.

The plan closes itself when all its phases are `done` or `cancelled`.

## Other commands

| Need | Command |
|---|---|
| Owner, priority, model, blockers | `pnpm task set ABC-12.1 owner=lan model=opus blocked_by=ABC-12.2` |
| Path of a task file | `pnpm task path ABC-12.1` |
| Board as JSON | `pnpm task list --all --json` |
| Kanban | the spec hub dev server, `/tasks`; dragging a card there runs `pnpm task status` |
| Two plans with one number | `pnpm task renumber <plan folder>` (printed by `pnpm task check`) |
| A new plan or phase | the `task-plan` skill |
