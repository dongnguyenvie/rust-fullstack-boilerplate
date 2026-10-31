---
title: "BP-1.33 Tests: web unit placeholders and e2e smoke"
id: BP-1.33
kind: phase
plan: BP-1
status: todo
area: test
model: sonnet
brainstorm: no
priority: P0
owner:
branch:
blocked_by: [BP-1.30]
specs: []
created: 2026-11-01
updated: 2026-11-01
order: 33
---

# BP-1.33 Tests: web unit placeholders and e2e smoke

Plan: [BP-1](./plan)

## Goal

Web unit placeholders filled and the web e2e smoke passes against the stripped API.

## Spec

ENG-441; `scripts/e2e-web`.

## Files owned

- Modify: `apps/web/**/*.spec.ts` / `*.test.ts` placeholders, `scripts/e2e-web/**` (flow only, not product code).
- Not owned: product code (fix phases).

## Steps

1. Merge `origin/plan/bp-1`; `pnpm install && pnpm generate`.
2. Collect the *Tests needed* lines from the Notes of every BP-1 phase file in `apps/specs/specs/tasks/bp-001-261101-0213-foundation-strip` (grep `Tests needed`) and the skipped placeholders in code (`grep -rn 'test ticket:'`); take the ones of your area. Fill placeholder bodies in place (same file and name), following the project's test helpers (`internal/testutil`, existing `*_test.go` / `*.spec.ts`).

A failure in **implementation code** is not fixed here: `pnpm task fix BP-1.33 "<wrong behaviour>" --area <area> --test "<command>"`, commit the new fix phase file, keep going, and end `blocked` if any fix was filed. A failure in a test you own (stale expectation of a removed feature, wrong helper) you fix here.

Always: commit on `task/bp-1-33` (`test: <what>`, last line `BP-1.33`), merge `origin/plan/bp-1` (never rebase) before the final run, push `task/bp-1-33` to origin. Shared machine: test services only through `apps/api/scripts/test-stack.sh` (its own containers and ports); stop them at the end (`test-stack.sh down`); no other containers, never touch other projects' services.
3. `pnpm --filter web test` (if the project has it), then the e2e smoke `pnpm e2e:web` with the API on the test stack (`test-stack.sh up` + env; API booted as `pnpm e2e:web` expects). Flow: sign in → onboarding name → home → members → open chat → send message → gallery upload → block/report; admin sign-in → reports queue.
4. Stop everything you started.

## Acceptance

- [ ] Web tests and `pnpm e2e:web` green, or fix phases filed.

## Gates

- [ ] `pnpm e2e:web`.

## Notes

## Log
