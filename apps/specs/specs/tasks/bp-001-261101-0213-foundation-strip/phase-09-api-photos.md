---
title: "BP-1.9 API: photos as a member gallery"
id: BP-1.9
kind: phase
plan: BP-1
status: in-progress
area: api
model: sonnet
brainstorm: no
priority: P0
owner: Nolan
branch: task/bp-1-9
blocked_by: [BP-1.4]
specs: []
created: 2026-11-01
updated: "2026-11-01"
order: 9
started: "2026-11-01"
started_at: "2026-10-31T19:39:47.751Z"
---

# BP-1.9 API: photos as a member gallery

Plan: [BP-1](./plan)

## Goal

`photos` is a member gallery.

## Spec

Rules from BP-1.3 Notes (merge `plan/bp-1` first if BP-1.3 is merged); `docs/new-project.md` §2 row for `photos`.

## Files owned

- Modify/delete: `apps/api/module/photos/**`, its `internal/app/adapters_photos.go` and its own adapter entries, its `internal/enum/<photos>.go` and matching `packages/core/src/enums|constants/<photos>.ts` (ENG-574), `internal/app/adapters_photos.go`.
- Not owned: other modules, `migrations/`, `common/apperror/codes.go`, `module/users/registry.go`, `modules.go` beyond this module's `New(...)` call (BP-1.13 owns shared files; list needed changes in Notes).

## Steps

1. Merge `origin/plan/bp-1`. Read the module and §2.
2. Cut: profile video, blur copies, profile-specific ordering ties to `profiles`, photo-review hooks into moderation screening. Keep upload (HEIC→JPEG, metadata strip via `component/imageproc`), list own, delete, reorder, read another member's gallery (refused when blocked, through a port answered by safety).
3. Remove the cut operations from `transport/http`, biz files, storage files, jobs/listeners (`model/jobs.go`), and their `port` methods if no kept consumer uses them.
4. Tables you no longer use, error code groups to drop, registry rows: list in Notes for BP-1.13 (do not edit the baseline).
5. Resolve every `TODO(BP-1.9)` left by BP-1.4.

Always: commit on `task/bp-1-9` as you go (`<area>: <what>`, last line `BP-1.9`), merge `origin/plan/bp-1` (never rebase) before the final gate, push the branch `task/bp-1-9` to origin (never `plan/bp-1` / `master`). Placeholders only, no real tests (owner rule): a test you would write becomes a named skipped stub next to the code (Go `t.Skip("test ticket: <scenario>")`, TS `it.todo("<scenario>")`) and a line under *Tests needed* in Notes.

## Acceptance

- [ ] `module/photos` holds only the kept behaviour; `go build ./... && go vet ./...` pass.

## Gates

- [ ] `pnpm --filter api lint`, `pnpm --filter api typecheck`, `pnpm format:check`. Shared checks (`check:enums`, `check:user-data`, `check:migrations`, `check:openapi`) may stay red until BP-1.13: list them.

## Notes

- Rewrite PRO-20..28 citations to the PHO rules of photos.md (mapping in BP-1.3 Notes). (from BP-1.2)

## Log

- 2026-11-01 todo → in-progress (Nolan)
