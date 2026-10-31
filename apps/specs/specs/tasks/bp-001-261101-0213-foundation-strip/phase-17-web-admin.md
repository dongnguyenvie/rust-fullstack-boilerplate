---
title: "BP-1.17 Web: admin console trimmed"
id: BP-1.17
kind: phase
plan: BP-1
status: todo
area: web
model: sonnet
brainstorm: no
priority: P0
owner:
branch:
blocked_by: [BP-1.14]
specs: []
created: 2026-11-01
updated: 2026-11-01
order: 17
---

# BP-1.17 Web: admin console trimmed

Plan: [BP-1](./plan)

## Goal

Admin console keeps foundation features and the slim moderation queue.

## Spec

BP-1.3 rules; `docs/new-project.md` §3.8, §3.9.

## Files owned

- Modify: `features/admin-queues` (reports, appeals only; no photo review / verification / flags of removed modules), `admin-ban-list` keep, `admin-users` and `admin-metrics` sections trimmed, `pages/admin/index`, `ADMIN_NAV`.

## Steps

1. Merge `origin/plan/bp-1`; `pnpm install && pnpm generate`.
2. Follow the admin tags left in Orval; remove dead permissions in nav.

Always: commit on `task/bp-1-17` as you go (`<area>: <what>`, last line `BP-1.17`), merge `origin/plan/bp-1` (never rebase) before the final gate, push the branch `task/bp-1-17` to origin (never `plan/bp-1` / `master`). Placeholders only, no real tests (owner rule): a test you would write becomes a named skipped stub next to the code (Go `t.Skip("test ticket: <scenario>")`, TS `it.todo("<scenario>")`) and a line under *Tests needed* in Notes.

## Acceptance

- [ ] Removed features gone; the demo screens render with the generated API hooks; no dead imports.

## Gates

- [ ] `pnpm gates:web`, `pnpm check:strip apps/web` (for owned paths).

## Notes

## Log
