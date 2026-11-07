---
title: "BP-2.4 new-project script: clone with selected apps and backend"
id: BP-2.4
kind: phase
plan: BP-2
status: todo
area: infra
model: sonnet
brainstorm: no
priority: P1
owner:
branch:
blocked_by: [BP-2.1]
specs: []
created: 2026-11-07
updated: 2026-11-07
order: 4
---

# BP-2.4 new-project script: clone with selected apps and backend

Plan: [BP-2](./plan)

## Goal

`pnpm new-project` clones the boilerplate into a new folder with only the picked apps, renamed root package and task prefix, fresh history, and a printed next-steps list; `--dry` prints what it would do without writing.

## Spec

`docs/new-project.md` §3.1, §3.2, §3.9 *An app not built*; plan *Design* and *Decisions* (refused combinations); BP-2.2 rules once merged.

## Files owned

- Create: `scripts/new-project.mjs`, `scripts/new-project/apps.mjs` (one entry per app: folder, root scripts/gates it owns, config lines in `tasks.config.json` areas/gates, `.ls-lint.yml` block, CI workflow, compose services, Orval/`check:*` scripts that name it), placeholder `scripts/new-project.test.mjs` with `test.todo` stubs.
- Modify: root `package.json` (one `new-project` script line only).

## Steps

1. Node built-ins only (`node:child_process`, `node:fs`, `node:path`, `node:util` `parseArgs`). Flags per plan *Design*; validate: kebab name, PascalCase-ish display, 2–4 uppercase prefix, apps subset, refused combos with a clear message, `--dest` must not exist.
2. Steps: `git clone [--depth 1]` from `--source` (default `git remote get-url origin`); for each app not picked: delete its folder and apply its `apps.mjs` edits (remove root scripts and the `&&` parts of compound scripts that name it, drop its area and gate from `tasks.config.json`, its `.ls-lint.yml` block, its workflow, its compose services); set root `name`/`description`; `tasks.config.json` `prefix`; remove `apps/specs/specs/tasks/bp-*`; `--history fresh` → remove `.git`, `git init -b master`, one commit `chore: start from go-ts-boilerplate <sha>`; `upstream` → rename `origin` to `upstream`.
3. Print next steps (the §3.3 rename sweep, `pnpm run setup`, `pnpm check:strip --group names`, the ACM-1 strip plan). `--json` prints the same as data for the skill.
4. Edits to JSON files go through parse/stringify; edits to `package.json` scripts keep order.
5. Run it once with `--dry` and once for real into the scratch folder of your machine with `--apps go-api,web` and `--source .`; `node -e` read the result's `package.json`; delete the scratch clone. Do not run `pnpm install` in the clone.

Always: commit on `task/bp-2-4` as you go (`<area>: <what>`, last line the phase id), merge `origin/plan/bp-2` (never rebase) before the final gate. No real tests (owner rule): a test you would write becomes a named skipped stub next to the code (Rust `#[test] #[ignore = "test ticket: <scenario>"]`, JS `it.todo("<scenario>")` / `test.todo`) and a line under *Tests needed* in Notes. Small additive edits outside *Files owned* that the change needs (a doc line naming a path, an ls-lint entry) are allowed: do them and list them in Notes.

## Acceptance

- [ ] `--dry` and a real run with `--apps go-api,web` behave as above; `--apps rust-api,web` is refused.
- [ ] No reference to a deleted app is left in the clone's root `package.json`, `tasks.config.json`, `.ls-lint.yml`.

## Gates

- [ ] `pnpm gates:infra`, `pnpm format:check`. Before done: merge `origin/plan/bp-2` and run them again. Work left: `pnpm task status BP-2.4 blocked`, never done.

## Notes

## Log
