---
title: "BP-1.4 API: dating core out (profiles, discovery, swipes, matches) and wiring"
id: BP-1.4
kind: phase
plan: BP-1
status: todo
area: api
model: opus
brainstorm: no
priority: P0
owner:
branch:
blocked_by: [BP-1.1]
specs: []
created: 2026-11-01
updated: 2026-11-01
order: 4
---

# BP-1.4 API: dating core out (profiles, discovery, swipes, matches) and wiring

Plan: [BP-1](./plan)

## Goal

Modules `profiles`, `discovery`, `swipes`, `matches` are deleted and `go build ./...` / `go vet ./...` pass with every kept module still wired; consumers whose provider is gone get a no-op or lose the field (§3.6 steps 1–5 for these four).

## Spec

ENG-570; `docs/new-project.md` §3.6, pitfalls 1, 2, 3, 13.

## Files owned

- Delete: `apps/api/module/{profiles,discovery,swipes,matches}/`, `internal/app/adapters_{profiles,swipes,matches}.go`, the dating HTTP tests `internal/app/{dating,deck}_http_test.go`, their `internal/enum` files (`profile.go`, `swipe.go`, …) and `internal/testutil` builders/suites.
- Modify (wiring owner): `internal/app/modules.go`, `providers.go`, `events.go`, the remaining `adapters_*.go`, `internal/platform/deps.go` / `internal/app/deps.go` only if a field served only these modules; in kept modules ONLY the minimal lines that import the removed modules (chats `module.go` match listeners → leave a `// TODO(BP-1.5)` and drop the listen lines; notifications push gate fields → BP-1.11 cleans; admin sources; users providers).
- Not owned: `migrations/`, `common/apperror/codes.go`, `packages/core`, `module/users/registry.go` (BP-1.13).

## Steps

1. Delete the four modules, `go build ./...`, follow the compiler (§3.6 order).
2. Every removed provider field of a kept consumer: drop it, or bind a neutral no-op in that consumer's `adapters_<consumer>.go` with `// TODO(BP-1.x)` naming the owning phase.
3. `realtime.New`: drop `mt` from Sources.
4. Leave the old enum values / error codes / tables in place if still referenced by `codes.go` or the baseline — BP-1.13 removes them; list them in Notes.
5. `pnpm --filter api typecheck` (go vet compiles `_test.go`): fix compile errors in kept tests by deleting dating-only cases.
6. In Notes: per kept module, the TODOs you left for BP-1.5..1.12.

Always: commit on `task/bp-1-4` as you go (`<area>: <what>`, last line `BP-1.4`), merge `origin/plan/bp-1` (never rebase) before the final gate, push the branch `task/bp-1-4` to origin (never `plan/bp-1` / `master`). Placeholders only, no real tests (owner rule): a test you would write becomes a named skipped stub next to the code (Go `t.Skip("test ticket: <scenario>")`, TS `it.todo("<scenario>")`) and a line under *Tests needed* in Notes.

## Acceptance

- [ ] `ls apps/api/module` has no profiles/discovery/swipes/matches; `go build ./... && go vet ./...` pass; API boots wiring-wise (`go run ./cmd/openapi` exits 0).

## Gates

- [ ] `gofmt`, `go vet`, `golangci-lint` via `pnpm --filter api lint` + `pnpm --filter api typecheck`. `check:enums`, `check:user-data`, `check:migrations`, `check:openapi` may be red until BP-1.13: list which in Notes.

## Notes

## Log
