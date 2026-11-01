---
title: "BP-1.25 API: chats member summary photo through photos"
id: BP-1.25
kind: phase
plan: BP-1
status: done
area: api
model: sonnet
brainstorm: no
priority: P0
owner: Nolan
branch: task/bp-1-25
blocked_by: [BP-1.13]
specs: []
created: 2026-11-01
updated: "2026-11-01"
order: 25
started: "2026-11-01"
finished: "2026-11-01"
minutes: 1
---

# BP-1.25 API: chats member summary photo through photos

Plan: [BP-1](./plan)

## Goal

The chats member summary (`photoUrl` in conversation views, chat.md API) is filled from the member's first gallery photo through a consumer-declared port, not left empty.

## Spec

chat.md member summary rows, PHO rules for visibility (photos.md); see the note in `apps/api/module/chats/biz/conversation_view.go`.

## Files owned

- Modify: `apps/api/module/chats/**` (a `Photos` provider interface in chats' Providers, used by the conversation / member summary views), `apps/api/internal/app/adapters_chats.go` (bind it to photos `FirstPhotos`), chats' `New(...)` line in `internal/app/modules.go`, `openapi.yaml` regen.
- Not owned: `module/photos` (use its existing port; if a method is missing, add it in `module/photos/port` and its `*_reads.go` only), demo-member code (BP-1.24).

## Steps

1. Merge `origin/plan/bp-1`; read the note in `conversation_view.go`.
2. Declare the interface in chats, bind in `adapters_chats.go`, fill `photoUrl`; blocked members get no photo (photos port already checks visibility).
3. `pnpm --filter api openapi`.

Always: commit on `task/bp-1-25` as you go (`<area>: <what>`, last line `BP-1.25`), merge `origin/plan/bp-1` (never rebase) before the final gate, push the branch `task/bp-1-25` to origin (never `plan/bp-1` / `master`). Placeholders only, no real tests (owner rule): a test you would write becomes a named skipped stub next to the code (Go `t.Skip("test ticket: <scenario>")`) and a line under *Tests needed* in Notes.

## Acceptance

- [ ] Goal met; `go build ./... && go vet ./...` pass.

## Gates

- [ ] `pnpm gates:api` (check:migrations red on plan/bp-1 is expected, plan decision), `pnpm format:check`.

## Notes

## Log

- 2026-11-01 todo → in-progress (Nolan)
- 2026-11-01 in-progress → done (Nolan) in 1m: chats Photos provider (FirstPhotos) fills member summary photoUrl; bound in modules.go to photos port. Tests needed (unit): conversations fills photoUrl, null for empty gallery.
