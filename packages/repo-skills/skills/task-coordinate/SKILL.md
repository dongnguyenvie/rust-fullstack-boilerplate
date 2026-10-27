---
name: task-coordinate
description: Run a planned task (ABC-12) to the end by handing its phases to fresh workers — subagents, Orca workers, terminal agents, or yourself — in waves, each phase in its own git worktree, merging their branches into one integration branch. Cheap on tokens and safe to leave running. Use when asked to implement, run, execute or finish a whole plan or several phases ("làm hết plan", "chạy HF-12", "impl all phases", "điều phối", "run the plan").
---

# task-coordinate: phases to workers, waves to the end

You coordinate; workers implement. You never implement a phase yourself unless the plan is tiny
(mode `self`). `ABC` is the project prefix (`pnpm task --help`).

## Token and safety rules

- **Briefs come from `pnpm task prompt <id>`**, never hand-written: short, self-contained, same
  every time. Pass it as the worker's whole prompt.
- **Read replies, not transcripts.** A worker answers in 3 lines; check state with
  `pnpm task list --plan ABC-12` and merge. Do not read worker diffs or logs unless a merge
  conflicts or a gate fails.
- **One phase per worker, one worker per phase**, each in its own worktree and branch
  (`task/abc-12-1`). Only you merge, only into the integration branch.
- **Model per phase** comes from the phase file (`model`); do not upgrade it to be safe.
- Do not re-plan mid-run. A blocked phase gets its note answered or becomes a new phase
  (`task-plan`), not a rewrite.

## Pick the mode (once per run)

| Mode | Use when | How one phase runs |
|---|---|---|
| `subagent` | Default in Claude Code | Agent tool, `model` = the phase's model, prompt = the brief; run a wave's agents in parallel, in the background |
| `orca` | The user wants Orca terminals or supervision | `orca orchestration worker-start --spec "<brief>" --worktree path:<dir> --agent claude --model <model>`; wait with the `orchestration` skill's loop |
| `terminal` | Another tool or a person runs the workers | Print each brief; wait for the user to say a phase is done |
| `self` | 1–2 small phases, nothing parallel | Do the phase yourself with `task-run`, in a worktree all the same |

## Run

```sh
git switch -c plan/abc-12              # the integration branch (or reuse the one you are on)
pnpm task next --json                  # the wave: todo phases whose blockers are done
```

For each phase in the wave (at most 3–4 at once; never two that own the same files):

```sh
pnpm task worktree ABC-12.1 --setup --start   # worktree + branch from here, skills linked,
                                              # deps installed, phase in progress (commits that file)
pnpm task prompt ABC-12.1                     # the brief; default: worker does not push
```

Dispatch the brief in your mode. When a worker replies:

1. `done`: `git merge --no-ff task/abc-12-1`, then `pnpm task worktree ABC-12.1 --remove`.
   A conflict: keep both sides' intent; if it is not obvious, merge nothing and hand the
   conflict back to that worker.
2. `blocked`: read the note in `pnpm task show ABC-12.1`. Answer it in the phase's *Notes* (commit)
   and dispatch again, or ask the user if it is a product decision.
3. After merging a wave, run the fast gates of the areas it touched once on the integration
   branch; a failure becomes a fix phase (`pnpm task fix …` from the plan's test phase, or a new
   phase), not a silent edit by you.
4. Next wave: `pnpm task next --json` again. Merged phases unblock the next ones.

**Test phase** (last, alone): same flow. If it creates fix phases (`pnpm task fix`), it ends
`blocked`; merge it, run the fix phases as the next wave, then dispatch the test phase again: its
brief tells it to rerun only what failed.

## Finish

When `pnpm task list --plan ABC-12` shows `done`: `pnpm task check`, the project's full gates once
(`typecheck:all` or equivalent), then sync or open one PR from the integration branch, as the user
asked. Report: phases done, fix phases created, anything left open.
