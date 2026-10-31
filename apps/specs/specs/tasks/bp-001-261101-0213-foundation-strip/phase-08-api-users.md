---
title: "BP-1.8 API: users adapted, member directory"
id: BP-1.8
kind: phase
plan: BP-1
status: todo
area: api
model: sonnet
brainstorm: no
priority: P0
owner:
branch:
blocked_by: [BP-1.4]
specs: []
created: 2026-11-01
updated: 2026-11-01
order: 8
---

# BP-1.8 API: users adapted, member directory

Plan: [BP-1](./plan)

## Goal

`users` is adapted per §2 and serves a member directory.

## Spec

Rules from BP-1.3 Notes (merge `plan/bp-1` first if BP-1.3 is merged); `docs/new-project.md` §2 row for `users`.

## Files owned

- Modify/delete: `apps/api/module/users/**`, its `internal/app/adapters_users.go` and its own adapter entries, its `internal/enum/<users>.go` and matching `packages/core/src/enums|constants/<users>.ts` (ENG-574), `internal/app/adapters_users.go`.
- Not owned: other modules, `migrations/`, `common/apperror/codes.go`, `module/users/registry.go`, `modules.go` beyond this module's `New(...)` call (BP-1.13 owns shared files; list needed changes in Notes).

## Steps

1. Merge `origin/plan/bp-1`. Read the module and §2.
2. Cut: birthday, gender, interestedIn, location, underage block, passports, dating onboarding steps (onboarding = `name` only, then `ACTIVE`, pitfall 10). Keep account, identities, email/phone change, delete + purge, export, locale, last-active. Add `GET /v1/members` (BP-1.3 rule) via `pnpm gen api:operation`; it reads blocks through a consumer-declared port answered by safety (`adapters_users.go`). Adapt export sources and admin index in `adapters_users.go` to kept modules only (pitfall 3).
3. Remove the cut operations from `transport/http`, biz files, storage files, jobs/listeners (`model/jobs.go`), and their `port` methods if no kept consumer uses them.
4. Tables you no longer use, error code groups to drop, registry rows: list in Notes for BP-1.13 (do not edit the baseline).
5. Resolve every `TODO(BP-1.8)` left by BP-1.4.

Always: commit on `task/bp-1-8` as you go (`<area>: <what>`, last line `BP-1.8`), merge `origin/plan/bp-1` (never rebase) before the final gate, push the branch `task/bp-1-8` to origin (never `plan/bp-1` / `master`). Placeholders only, no real tests (owner rule): a test you would write becomes a named skipped stub next to the code (Go `t.Skip("test ticket: <scenario>")`, TS `it.todo("<scenario>")`) and a line under *Tests needed* in Notes.

## Acceptance

- [ ] `module/users` holds only the kept behaviour; `go build ./... && go vet ./...` pass.

## Gates

- [ ] `pnpm --filter api lint`, `pnpm --filter api typecheck`, `pnpm format:check`. Shared checks (`check:enums`, `check:user-data`, `check:migrations`, `check:openapi`) may stay red until BP-1.13: list them.

## Notes

## Log
