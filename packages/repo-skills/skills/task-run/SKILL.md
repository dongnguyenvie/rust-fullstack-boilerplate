---
name: task-run
description: Work an in-repo task (ABC-12.1, managed by `pnpm task`) — pick it up, brainstorm or skip, follow its phase file, keep status and log current, commit with its id, close it, sync. Also for the board, status changes and moving tasks. Use when asked to do, continue, finish, block or check a task or ticket ("làm task", "nhận task", "xong task", "task nào đang mở", "kanban", "what's next").
---

# task-run: one phase from pick-up to sync

The phase file is the ticket, its frontmatter the state, its `## Log` the history. Change state only
through `pnpm task`; edit the body by hand (notes, ticked boxes). `ABC` is the project prefix
(`pnpm task --help` prints it). The project's agent guide (`CLAUDE.md`, `AGENTS.md`) has the
workflow, gates, commit format and sync command this skill refers to.

**Started from a brief** (`You are the worker for ABC-12.1 …`, printed by `pnpm task prompt`): the
brief is authoritative and complete. Follow its steps in order, work only in the folder it names,
and use its sync line (usually: commit, do not push, the coordinator merges). This skill is then only
the reference for those steps. If an Orca preamble with Task and Dispatch IDs came with it, also
meet Orca's worker obligations (`ask` for questions, one `worker_done` with the outcome).

## Find work

```sh
pnpm task next                        # ready phases (todo, blockers closed), highest priority first
pnpm task next --area api --model sonnet
pnpm task list                        # the whole board
pnpm task show ABC-12.1               # the ticket
```

Without a task id from the user, take the first phase `pnpm task next` prints (filtered to your area
and model when you run as a worker) and say which one.

## Start

Alone (no brief): bring the branch up to date as the agent guide says. For parallel work, take your
own checkout first: `pnpm task worktree ABC-12.1 --setup` (then work in the folder it prints). Then:

```sh
pnpm task start ABC-12.1              # in-progress, owner, branch, started, log line
                                      # refuses a phase someone else has in progress (--force takes over)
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

**Implementation and fix phases: speed first.** Run only the fast checks in *Gates* (format, lint,
typecheck, structure): no tests, no build, no dev server, no e2e. Do not write tests; they belong to
the plan's `test` phase.

**Test phase:**

1. Write the tests the phase lists for the whole plan, then run them.
2. A failing test that is itself wrong: fix the test here.
3. A bug in implementation code: do not fix it here. One fix phase per bug:

   ```sh
   pnpm task fix ABC-12.5 "<wrong behaviour>" --area api --model haiku \
     --test "<file › test name>" --expected "<…>" --actual "<…>"
   ```

   It creates the fix phase, adds it to this phase's `blocked_by` and moves this phase to
   `blocked`. Pick the model by the fix (`haiku` one-liner, `sonnet` logic, `opus` concurrency or
   data). Commit the test files and the task files, sync, and stop.
4. When the fix phases are done, take this phase again (`pnpm task start ABC-12.5`), rerun only the
   tests that failed and the files around them, and repeat 2–3 until green. Then `done`.

**Fix phase** (`fixes:` names the test phase): reproduce from the failing test named in *Bug*, fix
the implementation, never the test (a wrong test goes back to the test phase in *Notes*). Fast checks
only; the test phase reruns the tests.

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
| A bug found by the test phase | `pnpm task fix ABC-12.5 "<wrong behaviour>" --area api` |
| Two plans with one number | `pnpm task renumber <plan folder>` (printed by `pnpm task check`) |
| A worktree for a phase, or remove it | `pnpm task worktree ABC-12.1 --setup` / `--remove` |
| A new plan or phase | the `task-plan` skill |
| Run a whole plan with workers | the `task-coordinate` skill |
