# @repo/repo-skills

Tasks in the repo instead of an issue tracker, and the agent skills that plan and run them. No
dependencies: plain Node ESM scripts, markdown templates and `SKILL.md` files. In this repo the rules
are engineering.md ENG-538 and ENG-539; the conventions are in `apps/specs/specs/tasks/_index.md`.

```
packages/repo-skills/
  tasks.config.json        prefix, tasks folder, areas, models: the only project-specific file
  scripts/task.mjs         `pnpm task`: new, phase, fix, list, next, worktree, prompt, show, start,
                           status, done, set, check, renumber
  scripts/lib/tasks.mjs    the model (parse, ids, derived plan status), shared by the commands
  scripts/link-skills.mjs  `pnpm skills:link`: symlinks skills/* into .claude/skills and .agents/skills
  templates/plan.md        a new plan.md
  templates/phase.md       a new phase file
  templates/fix.md         a fix phase, created by `pnpm task fix` from the test phase
  skills/task-plan/        request → plan + phases (brainstorm or skip, model per phase, test phase last)
  skills/task-run/         one phase: start → brainstorm or skip → do → done → sync
  skills/task-coordinate/  a whole plan: waves of workers (subagent, Orca, terminal or self), one
                           worktree per phase, merges into one integration branch
```

## The model

```
<tasksDir>/hf-012-261027-1430-match-expiry/   plan folder: number, YYMMDD-HHMM, slug
  plan.md                                     HF-12
  phase-01-api-schema.md                      HF-12.1  one worker ticket
  phase-02-tests.md                           HF-12.2  area: test, blocked by every other phase
```

- **State lives in the phase file only** (`status`, `owner`, `branch`, plus a `## Log` line per
  change). Nothing writes a shared board file, so parallel workers never conflict on task state.
  The board is computed: `pnpm task list`, or the spec hub's `/tasks` page.
- **A plan's status is derived** from its phases (any moving → in-progress, all closed → done).
- **Numbers**: `new` takes max + 1. The timestamp keeps folder names unique across machines; if two
  plans still share a number after a sync, `check` names the later one and `renumber` moves it.
- **Speed first**: implementation phases run fast checks only; one `test` phase at the end writes and
  runs the tests, and each bug it finds becomes a fix phase (`pnpm task fix`) that blocks it until
  fixed. Then the test phase reruns only what failed.
- **Per phase**: `area`, `model` (`opus` / `sonnet` / `haiku`: what the worker runs on),
  `brainstorm` (`yes`: write options and a decision before code; `no`: steps are decided),
  `priority`, `blocked_by`, `specs`.

## Commands

```sh
pnpm task --help
pnpm task new "Match expiry" --priority P1 --specs RULE-1
pnpm task phase HF-12 "API: expire job" --area api --model sonnet --brainstorm no
pnpm task phase HF-12 "Tests: match expiry" --area test --blocked-by HF-12.1
pnpm task fix HF-12.2 "expired match still listed" --area api --model haiku --test "matches.spec › hides expired"
pnpm task list [--all] [--status todo] [--area api] [--owner lan] [--json]
pnpm task start HF-12.1        # in-progress, owner = git user.name, branch
pnpm task status HF-12.1 blocked --note "why"
pnpm task done HF-12.1 --note "what shipped"
pnpm task set HF-12.1 model=opus blocked_by=HF-12.2
pnpm task check                # every file valid; --ids: duplicate numbers only
pnpm task renumber hf-012-261027-1430-match-expiry
```

The script never commits or pushes; the skills say when to.

## Running a plan with workers

The `task-coordinate` skill (no Orca required):

```sh
pnpm task next --json                          # this wave
pnpm task worktree HF-12.1 --setup --start     # ../<repo>-worktrees/task-hf-12-1 on branch task/hf-12-1
pnpm task prompt HF-12.1                       # the worker's whole brief (~15 lines)
# worker: a subagent (model from the phase), an Orca worker, a terminal agent, or you
git merge --no-ff task/hf-12-1 && pnpm task worktree HF-12.1 --remove
```

Config for this: `worktreeDir` (default `../<repo>-worktrees`), `worktreeSetup` (commands `--setup`
runs in a new worktree: install, builds, codegen), `syncCommand` (what a brief says for
`--sync default`).

## Using it in a new project

The package only assumes a pnpm workspace and Node 22+. To carry it over:

1. Copy `packages/repo-skills/` into the new repo (or start from this repo as the template).
2. Edit `tasks.config.json`: `prefix` (ids `ABC-12`, folders `abc-012-…`), `tasksDir`, `areas` (the
   project's apps and kinds of work; keep `test`), `models`, `defaultModel`, `syncCommand`,
   `worktreeDir`, `worktreeSetup`.
3. Root `package.json` scripts:
   `"task": "node packages/repo-skills/scripts/task.mjs"`,
   `"skills:link": "node packages/repo-skills/scripts/link-skills.mjs"`; run `pnpm skills:link`
   (add it to the setup script) and keep `.claude/` and `.agents/` gitignored.
4. In the sync script, run `node packages/repo-skills/scripts/task.mjs check --ids` after the rebase
   and stop on failure.
5. Name the task folder, the commit trailer (`ABC-12.1`) and the two skills in the agent guide
   (`CLAUDE.md` / `AGENTS.md`). The skills read the project's workflow, gates and sync command from
   there, so they need no edits.
6. Board: the spec hub of the template repo (`apps/specs`) shows any corpus file with `kind: plan|phase` at
   `/tasks` (`src/core/tasks.ts`, `src/pages/tasks-page.tsx`, the `task-board` plugin in
   `vite.config.ts`). Without a hub, `pnpm task list` is the board.
