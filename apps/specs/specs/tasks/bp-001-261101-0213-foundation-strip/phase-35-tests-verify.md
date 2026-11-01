---
title: "BP-1.35 Tests: full verification and boot"
id: BP-1.35
kind: phase
plan: BP-1
status: done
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
finished: "2026-11-01"
minutes: 8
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
- BP-1.35 result (plan branch at f4327be5). Fixed in tests: 7 golangci-lint findings in the Go tests of earlier test tickets (errorlint x4+2, gosec, staticcheck QF1001, unused field); no product bug found.
- Green: `format:check`, `lint:names`, `check:i18n`, `lint:spec`, `check:docs`, `pnpm task check` (36 phases), `check:go` minus migrations, web `check-types`, mobile `check:structure` / `lint:unused` / `typecheck`, email `check-types`, `go test -race ./...` (24 packages, single and cluster), `pnpm --filter api test:http` single and cluster, `TestShutdownDrains` 3x in cluster (no flake).
- Expected red: `check:migrations` ("20261031120000_baseline.sql already on origin/master and was changed", plan decision, green after the PR merges). It makes `typecheck:all`, `check:go` and `gen:check` (97/98, only `api migrations` failed) stop red; every other step of each passes. `pnpm verify` = `typecheck:all` + `test:api`: tests green, typecheck red only on that check.
- `check:strip` (not a gate): names 218 hits / 68 files, terms 6237 hits / 603 files, 7081 total (next-fork baseline).
- Boot on the test stack (podman): `cmd/api` + `cmd/worker`, single and `DEPLOY_MODE=cluster` (redis): `/healthz` 200, `/readyz` 200, worker alive, clean SIGTERM, 0 ERROR logs.
- §6 checklist: check:strip passes: red (next-fork baseline, by design) / module list + modules.go: not re-checked here (BP-1.23) / one baseline migration, check:user-data: user-data pass, check:migrations red (expected) / check:go: red only on migrations / format:check, lint:names, check:i18n, lint:spec, check:docs, task check pass; typecheck:all, gen:check red only on migrations / verify tests + test:http pass, e2e:web not run (no dev servers on the shared machine), API and worker boot pass / dev client, accounts, Acme docs, acm-* tasks: fork-time steps, n/a.

## Log

- 2026-11-01 todo → in-progress (Nolan)
- 2026-11-01 in-progress → done (Nolan) in 8m: Full verification: all gates and tests green except documented check:migrations; API and worker boot OK in single and cluster; 7 test lint fixes
