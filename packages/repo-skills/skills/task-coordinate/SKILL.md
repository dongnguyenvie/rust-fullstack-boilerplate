---
name: task-coordinate
description: Run a planned task (ABC-12) to the end by handing its phases to fresh workers (subagents, Orca workers, terminal agents or yourself) in waves, one git worktree per phase, merging into one plan branch. Use when asked to implement, run or finish a whole plan or several phases ("làm hết plan", "chạy HF-12", "điều phối", "run the plan").
---

# task-coordinate: phases to workers, waves to the end

You coordinate; workers implement. `ABC` is the project prefix (`pnpm task --help`).

## Rules

- **Briefs come from `pnpm task prompt <id>`**, never hand-written; pass it as the worker's whole
  prompt.
- **Read replies, not transcripts.** Read state from `pnpm task show` / `list` after merging; read
  diffs and logs only when a merge conflicts or a gate fails.
- **One worker per phase**, each in its own worktree and branch (`task/abc-12-1`). Only you merge,
  only into the plan branch. Never commit on the default branch.
- **Merge, never rebase**, on both sides: a worker takes newer plan work with
  `git merge plan/abc-12` (its brief says so), you take the default branch with `git merge`. A
  rebase flattens the plan's `--no-ff` merges. A worker branch whose diff against the plan branch
  holds other phases' files was rebased: have the worker redo the update as a merge first.
- **Model** comes from the phase (`model`); do not upgrade it.
- Do not re-plan mid-run. **Add no phases while a test worker is out** (phase numbers would
  collide).

## Mode (once per run)

| Mode | Use when | How one phase runs |
|---|---|---|
| `subagent` | Default in Claude Code | Agent tool, `model` = the phase's model, prompt = the brief; a wave's agents in parallel, in the background |
| `orca` | The user wants Orca | `orca orchestration worker-start --spec "<brief>" --worktree path:<dir> --agent claude --model <model>`; wait with the `orchestration` skill |
| `terminal` | Another tool or a person runs workers | Print each brief; wait for the user |
| `self` | 1–2 small phases | Do it yourself with `task-run`, in the worktree all the same |

## Run

```sh
git switch -c plan/abc-12               # the plan branch, from the default branch
pnpm task next --plan ABC-12 --json     # the wave
```

Per phase in the wave (at most 3–4; never two that own the same files):

```sh
pnpm task worktree ABC-12.1 --setup --start   # .worktrees/task-abc-12-1, deps, in progress (commits)
pnpm task prompt ABC-12.1                     # the brief; the worker does not push
```

After **every** reply, done or blocked:

1. `git merge --no-ff task/abc-12-1` (a blocked branch merges too), then
   `pnpm task worktree ABC-12.1 --remove`, then `pnpm task check` (a duplicate phase number prints
   the `renumber` to run; commit it).
2. Conflict: keep both sides' intent; if unclear, `git merge --abort`, keep the worktree and tell the
   worker: "Conflict with plan/abc-12: in your worktree run `git merge plan/abc-12`, resolve keeping
   both sides' intent, commit, reply." Then merge again.
3. Blocked: `pnpm task show ABC-12.1`. Answer the note in its *Notes* (commit) and dispatch again
   (`worktree --setup --start`, `prompt`), or ask the user if it is a product decision.
4. After a wave, run the fast gates of the areas it touched once. A failure becomes a fix phase:
   `pnpm task fix <test phase> "<failure>" --area <area> --test "<gate command>"` (the test phase
   waits for it), never a silent edit by you.
5. Next wave: `pnpm task next --plan ABC-12 --json`.

**Test phase** (last, alone): same flow. Bugs it finds become fix phases and it ends `blocked`;
after merging, `next` lists the fix phases, then the test phase again once they are done (its brief
says rerun only what failed).

**`next` empty, plan not done**: `pnpm task list --plan ABC-12`. A `blocked` phase: step 3. An
`in-progress` phase with no worker out: dispatch it again.

## Finish

When `pnpm task list --plan ABC-12` shows `done`: `pnpm task check`, the project's full gates once,
then push the plan branch and open one PR to the default branch (if it moved: merge it into the
plan branch, gates, push). Never the rebasing sync script: it drops the merges. Report phases done,
fix phases created, anything open.
