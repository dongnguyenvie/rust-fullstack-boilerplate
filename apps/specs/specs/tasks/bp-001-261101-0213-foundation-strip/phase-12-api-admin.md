---
title: "BP-1.12 API: admin adapted"
id: BP-1.12
kind: phase
plan: BP-1
status: in-progress
area: api
model: sonnet
brainstorm: no
priority: P0
owner: Nolan
branch: task/bp-1-12
blocked_by: [BP-1.4]
specs: []
created: 2026-11-01
updated: "2026-11-01"
order: 12
started: "2026-11-01"
started_at: "2026-10-31T19:39:16.074Z"
---

# BP-1.12 API: admin adapted

Plan: [BP-1](./plan)

## Goal

`admin` keeps sign-in, RBAC, accounts, audit log, and only the metrics / member sections of kept modules.

## Spec

Rules from BP-1.3 Notes (merge `plan/bp-1` first if BP-1.3 is merged); `docs/new-project.md` §2 row for `admin`.

## Files owned

- Modify/delete: `apps/api/module/admin/**`, its `internal/app/adapters_admin.go` and its own adapter entries, its `internal/enum/<admin>.go` and matching `packages/core/src/enums|constants/<admin>.ts` (ENG-574), the admin wiring block in `internal/app/modules.go`.
- Not owned: other modules, `migrations/`, `common/apperror/codes.go`, `module/users/registry.go`, `modules.go` beyond this module's `New(...)` call (BP-1.13 owns shared files; list needed changes in Notes).

## Steps

1. Merge `origin/plan/bp-1`. Read the module and §2.
2. Cut: `admin.Providers{Sources, Sections}` entries of removed modules, `AdminMetric` values of the dating funnel, RBAC permissions of removed features (promo, verification, photo review). Keep permissions for moderation slim, support, users, campaigns, legal, config.
3. Remove the cut operations from `transport/http`, biz files, storage files, jobs/listeners (`model/jobs.go`), and their `port` methods if no kept consumer uses them.
4. Tables you no longer use, error code groups to drop, registry rows: list in Notes for BP-1.13 (do not edit the baseline).
5. Resolve every `TODO(BP-1.12)` left by BP-1.4.

Always: commit on `task/bp-1-12` as you go (`<area>: <what>`, last line `BP-1.12`), merge `origin/plan/bp-1` (never rebase) before the final gate, push the branch `task/bp-1-12` to origin (never `plan/bp-1` / `master`). Placeholders only, no real tests (owner rule): a test you would write becomes a named skipped stub next to the code (Go `t.Skip("test ticket: <scenario>")`, TS `it.todo("<scenario>")`) and a line under *Tests needed* in Notes.

## Acceptance

- [ ] `module/admin` holds only the kept behaviour; `go build ./... && go vet ./...` pass.

## Gates

- [ ] `pnpm --filter api lint`, `pnpm --filter api typecheck`, `pnpm format:check`. Shared checks (`check:enums`, `check:user-data`, `check:migrations`, `check:openapi`) may stay red until BP-1.13: list them.

## Notes

## Log

- 2026-11-01 todo → in-progress (Nolan)
