---
title: "BP-1.24 API: demo members out with the demo seed"
id: BP-1.24
kind: phase
plan: BP-1
status: todo
area: api
model: sonnet
brainstorm: no
priority: P0
owner:
branch:
blocked_by: [BP-1.13]
specs: []
created: 2026-11-01
updated: 2026-11-01
order: 24
---

# BP-1.24 API: demo members out with the demo seed

Plan: [BP-1](./plan)

## Goal

No demo-member concept is left in the API or the seed (ENG-404): no `is_demo` column, no demo filters or metrics, no demo seed; `check:strip apps/api packages` terms hits that BP-1.13 listed are gone.

## Spec

ENG-404, ENG-405, ENG-563 (schema change after the baseline = a new migration).

## Files owned

- Modify/delete (list from BP-1.13 Notes): users `IsDemo`, `MatchesReads` port (only `DemoMembers` uses it), storage `NOT is_demo` filters, member_metrics, admin_directory; moderation day_counts + `DemoMembers` dep; subscriptions metrics + providers; chats admin_counts; notifications send_campaign; admin user detail + port; `internal/app/modules.go` (only these provider lines) + `adapters_subscriptions.go`; config Seed demo fields + `apps/api/.env.example` `SEED_DEMO*`; `apps/api/README.md`; `apps/api/package.json` `seed:demo`; `apps/api/cmd/seed/demo.go` (delete) and its call sites in `cmd/seed`.
- Create: one migration `pnpm gen api:migration users drop_is_demo` (drop the column and any index on it; Down re-adds it). Do not edit the baseline again.
- Not owned: web/mobile, chats conversation views (BP-1.25), tests (BP-1.23).

## Steps

1. Merge `origin/plan/bp-1`; read BP-1.13 Notes (phase-13-api-finalize.md) *Blocked, left for a split*.
2. Remove the code paths, then the column through the new migration; `registry.go` if it lists the column.
3. `pnpm check:strip apps/api packages`: the demo/terms hits from BP-1.13 go to 0 (other hits: list them).
4. `pnpm --filter api openapi` if the admin contract changed.

Always: commit on `task/bp-1-24` as you go (`<area>: <what>`, last line `BP-1.24`), merge `origin/plan/bp-1` (never rebase) before the final gate, push the branch `task/bp-1-24` to origin (never `plan/bp-1` / `master`). Placeholders only, no real tests (owner rule): a test you would write becomes a named skipped stub next to the code (Go `t.Skip("test ticket: <scenario>")`) and a line under *Tests needed* in Notes.

## Acceptance

- [ ] Goal met; `go build ./... && go vet ./...` pass.

## Gates

- [ ] `pnpm gates:api` (check:migrations red on plan/bp-1 is expected, plan decision), `pnpm format:check`.

## Notes

## Log
