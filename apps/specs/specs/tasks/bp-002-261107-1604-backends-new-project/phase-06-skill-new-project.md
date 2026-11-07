---
title: "BP-2.6 Skill new-project: intake options, clone, hand-off to task-plan"
id: BP-2.6
kind: phase
plan: BP-2
status: todo
area: docs
model: opus
brainstorm: no
priority: P1
owner:
branch:
blocked_by: [BP-2.2, BP-2.4]
specs: []
created: 2026-11-07
updated: 2026-11-07
order: 6
---

# BP-2.6 Skill new-project: intake options, clone, hand-off to task-plan

Plan: [BP-2](./plan)

## Goal

A `new-project` agent skill, in the repo skill format, drives a fork from first question to the ACM-1 plan: §0 intake with options (apps as multi-select: go-api, rust-api, web, mobile), the brief, `pnpm new-project --dry`, the real clone, `gh repo create` on yes, then `task-plan`.

## Spec

BP-2.2 new-project skill rule; `docs/new-project.md` §0, §3.1–§3.5, §4; ENG-538.

## Files owned

- Create: `packages/repo-skills/skills/new-project/SKILL.md` (and `references/intake.md` if SKILL.md would pass ~150 lines).
- Modify: `packages/repo-skills/README.md` (skills list), `packages/repo-skills/scripts/link-skills.mjs` only if it needs a change (it links every folder with a SKILL.md).

## Steps

1. Read the three existing skills (`task-plan`, `task-run`, `task-coordinate`) for the format: frontmatter `name` + `description` with trigger phrases (EN and VI, e.g. "tạo project mới từ boilerplate", "clone boilerplate", "new project"), short rules, numbered flow, commands that exist.
2. Flow: (1) intake rounds of §0, ≤4 questions each, options with what each changes and the recommended one first; use a question tool only when it is clickable, else numbered lists in chat; apps question is a multi-select with the refused combinations explained; (2) brief back, wait for yes; (3) `pnpm new-project ... --dry --json`, show it; (4) real run; (5) ask before `gh repo create <owner>/<name> --private --source <dest> --push` (outward-facing); (6) in the clone: `pnpm run setup`, the §3.3 rename sweep, `pnpm check:strip --group names`; (7) hand off to `task-plan` for ACM-1 with the round-2 decisions.
3. Never: guess an answer, push before yes, strip modules in the script.
4. `pnpm skills:link` and check `.claude/skills/new-project` exists.

Always: commit on `task/bp-2-6` as you go (`<area>: <what>`, last line the phase id), merge `origin/plan/bp-2` (never rebase) before the final gate. No real tests (owner rule): a test you would write becomes a named skipped stub next to the code (Rust `#[test] #[ignore = "test ticket: <scenario>"]`, JS `it.todo("<scenario>")` / `test.todo`) and a line under *Tests needed* in Notes. Small additive edits outside *Files owned* that the change needs (a doc line naming a path, an ls-lint entry) are allowed: do them and list them in Notes.

## Acceptance

- [ ] Skill format matches the other repo skills; every command it names exists (`pnpm check:docs` if it scans skills).
- [ ] `pnpm skills:link` links it.

## Gates

- [ ] `pnpm gates:docs`, `pnpm format:check`. Before done: merge `origin/plan/bp-2` and run them again. Work left: `pnpm task status BP-2.6 blocked`, never done.

## Notes

## Log
