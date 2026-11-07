---
title: "RB-2.4 Spec and docs without Go: withdraw Go rules, rewrite guides"
id: RB-2.4
kind: phase
plan: RB-2
status: blocked
area: docs
model: sonnet
brainstorm: no
priority: P1
owner:
branch:
blocked_by: [RB-2.3]
specs: []
created: 2026-11-07
updated: "2026-11-07"
order: 4
---

# RB-2.4 Spec and docs without Go: withdraw Go rules, rewrite guides

Plan: [RB-2](./plan)

## Goal

The spec and docs have no Go: Go-only rules become withdrawn stubs (ENG-562: the row stays, text "Withdrawn: …, see ENG-<n>"), rules that still hold are rewritten for Rust (ENG-23, ENG-131, ENG-545, ENG-572, ENG-592, ENG-593, ENG-400, ENG-350/351 layout, ENG-530 toolchain); `docs/api-architecture.md` is removed and `docs/rust-api-architecture.md` is the API guide; root `CLAUDE.md`, `AGENTS.md`, `README.md`, `SUMMARY.md`, `docs/codebase-summary.md`, `docs/workflow.md`, `docs/new-project.md`, `docs/mobile-architecture.md`, `docs/web-architecture.md`, `apps/web/CLAUDE.md`, `apps/mobile/CLAUDE.md`, `packages/email/README.md` say Rust only.

## Spec

ENG-562 (withdrawn stubs), ENG-536 (docs cite rules, name only commands that exist), ENG-531 (spec first); RB-1 `plan.md` *Decisions* (folder stays `apps/rust-api`).

## Files owned

- Modify: `apps/specs/specs/boilerplate/engineering.md` (Go rules withdrawn or rewritten; ENG-580..599 lose "during the port" wording)
- Modify: `CLAUDE.md`, `AGENTS.md`, `README.md`, `SUMMARY.md`, `docs/codebase-summary.md`, `docs/workflow.md`, `docs/new-project.md`, `docs/web-architecture.md`, `docs/mobile-architecture.md`, `docs/rust-api-architecture.md`, `apps/web/CLAUDE.md`, `apps/mobile/CLAUDE.md`, `packages/email/README.md`, `packages/repo-skills/README.md`
- Delete: `docs/api-architecture.md` (links to it repointed)
- Create: `apps/rust-api/CLAUDE.md` (the app guide the root table names; short, cites ENG-580..599)

## Steps

1. `git grep -nE "\bGo\b|golang|goose|gin|huma|GORM|apps/api\b|--filter api\b|check:go" -- apps/specs/specs/boilerplate docs '*.md' ':!apps/specs/specs/tasks'`: classify each hit (withdraw / rewrite / delete line) in a Notes table before editing.
2. Engineering spec: for each Go-only rule write the stub (ENG-562); rewrite the rules that still hold with Rust paths and commands; ENG-592 becomes "the Rust API writes the contract"; ENG-593 "schema is sqlx migrations in `apps/rust-api/migrations`" (RB-2.2).
3. Root `CLAUDE.md`: apps table without `apps/api`, rules 2 / 3 / 4 / 7 / 8 / 9 / 11 rewritten (generators `rust:*`, Rust names, contract file, sqlx migrations, Rust registry, toolchain without Go, gates without `check:go`).
4. Docs: remove `docs/api-architecture.md`; every other doc names only commands that exist (`pnpm check:docs` checks anchors).
5. `pnpm lint:spec` 0 duplicates; `pnpm check:docs` green.

Always: this plan runs after every port plan (RB-1, RB-3..RB-7) is done; re-read the repo first (`git grep` the paths named here: a port phase may have moved one) and fix this body with `pnpm task decide RB-2 "…"` when a path changed. Work in the phase worktree on `task/rb-2-<n>`, commit `<area>: <what>` with the phase id as the last line, `git merge plan/rb-2` (never rebase) before the final gate. No tests in implementation phases (ENG-441): a test that would be needed is a line under *Tests needed* in Notes.

## Acceptance

- [ ] The grep of step 1 prints only withdrawn stubs and history lines (task files are excluded).
- [ ] `pnpm check:docs` and `pnpm lint:spec` pass.

## Gates

- [ ] `pnpm typecheck:all`.
- [ ] `pnpm format` then `pnpm format:check`; `pnpm check:docs`; `pnpm lint:spec` (0 duplicates).
- [ ] Before done: merge `plan/rb-2` and run them again. Work left: `pnpm task status <id> blocked`, never done.

## Notes

## Log

- 2026-11-07 todo → blocked: waits for RB-1 and the module-port plans
