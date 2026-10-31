---
title: "BP-1.21 Email, seeds, e2e smoke, generator samples"
id: BP-1.21
kind: phase
plan: BP-1
status: in-progress
area: infra
model: sonnet
brainstorm: no
priority: P0
owner: Nolan
branch: task/bp-1-21
blocked_by: [BP-1.13]
specs: []
created: 2026-11-01
updated: "2026-11-01"
order: 21
started: "2026-11-01"
started_at: "2026-10-31T20:26:50.147Z"
---

# BP-1.21 Email, seeds, e2e smoke, generator samples

Plan: [BP-1](./plan)

## Goal

Email, seeds, e2e smoke and generator samples match the stripped API (§3.10).

## Spec

ENG-404, ENG-405; pitfalls 4, 7, 8.

## Files owned

- Modify: `packages/email/src/templates` (remove dating templates; keep `appeal-decided`), `apps/api/cmd/seed/demo.go` + `seed:demo` script + `SEED_DEMO*` env (delete), `scripts/e2e-web/smoke.mjs`, `scripts/gen/check.mjs` + `scripts/gen/index.mjs` examples, `scripts/strip-terms.mjs` final pass.

## Steps

1. Merge `origin/plan/bp-1`.
2. Templates and the Go senders' template names; `pnpm --filter @repo/email export:go`.
3. Samples point at `users` / `support`; smoke SQL writes the new `users` columns.

Always: commit on `task/bp-1-21` as you go (`<area>: <what>`, last line `BP-1.21`), merge `origin/plan/bp-1` (never rebase) before the final gate, push the branch `task/bp-1-21` to origin (never `plan/bp-1` / `master`). Placeholders only, no real tests (owner rule): a test you would write becomes a named skipped stub next to the code (Go `t.Skip("test ticket: <scenario>")`, TS `it.todo("<scenario>")`) and a line under *Tests needed* in Notes.

## Acceptance

- [ ] `pnpm gen:check` all pass; no dating template.

## Gates

- [ ] `pnpm gates:email`, `pnpm gates:infra`, `pnpm check:strip packages/email scripts apps/api/cmd`.

## Notes

- Demo seed removal (cmd/seed/demo.go, seed:demo script, SEED_DEMO* env and config) moved to BP-1.24 with the is_demo column; do not touch them. (from BP-1.13)

## Log

- 2026-11-01 todo → in-progress (Nolan)
