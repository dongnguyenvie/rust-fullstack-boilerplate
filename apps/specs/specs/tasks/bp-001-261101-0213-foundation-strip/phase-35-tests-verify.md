---
title: "BP-1.35 Tests: full verification and boot"
id: BP-1.35
kind: phase
plan: BP-1
status: in-progress
area: test
model: sonnet
brainstorm: no
priority: P0
owner: Nolan
branch: task/bp-1-35
blocked_by: [BP-1.23, BP-1.32, BP-1.33, BP-1.34]
specs: []
created: 2026-11-01
updated: "2026-11-01"
order: 35
started: "2026-11-01"
started_at: "2026-11-01T03:03:17.687Z"
---

# BP-1.35 Tests: full verification and boot

Plan: [BP-1](./plan)

## Goal

The whole plan branch passes the full set once; the API and the worker boot; the PR can open.

## Spec

`docs/new-project.md` §6 checklist.

## Files owned

- Modify: nothing except test or tooling fixes that are clearly yours; product failures become fix phases.

## Steps

1. Merge `origin/plan/bp-1`; fresh `pnpm install && pnpm generate`.
2. Run: `pnpm format:check`, `pnpm typecheck:all`, `pnpm lint:names`, `pnpm check:i18n`, `pnpm lint:spec`, `pnpm check:docs`, `pnpm task check`, `pnpm gen:check`, `pnpm check:strip`, `pnpm verify`. Expected red only: `check:migrations` (plan decision, green after the PR merges): say so explicitly.
3. Boot on the test stack: `pnpm --filter api dev` (or `go run ./cmd/api`) and `go run ./cmd/worker` in `apps/api`, `/healthz` and `/readyz` 200, then stop; also `DEPLOY_MODE=cluster` with the stack's Redis.
4. Write the §6 checklist result in Notes (each box: pass / red with reason).
5. Failures: `pnpm task fix BP-1.35 …`, end `blocked`.

## Acceptance

- [ ] Full set green except the documented `check:migrations`; boot OK; §6 checklist in Notes.

## Gates

- [ ] As in step 2.

## Notes

- Coordinator: scripts/strip-terms.mjs was rewritten by BP-1.30 for the NEXT fork (it now lists this boilerplate's demo-module terms), so pnpm check:strip is expected to report the next-fork baseline (names ~220, terms ~6000 per BP-1.30 Notes); it is not a gate of this plan. Report its counts only.
- BP-1.32: TestShutdownDrains flaked once in cluster mode under load (not reproduced). Re-run it 3x in cluster; if it flakes again, file a fix phase, do not ignore.

## Log

- 2026-11-01 todo → in-progress (Nolan)
