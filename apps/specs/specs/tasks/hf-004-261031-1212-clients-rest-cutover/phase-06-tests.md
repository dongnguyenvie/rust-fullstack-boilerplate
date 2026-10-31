---
title: "HF-4.6 Tests: full gates, e2e web smoke, API and worker boot"
id: HF-4.6
kind: phase
plan: HF-4
status: in-progress
area: test
model: sonnet
brainstorm: no
priority: P0
owner: task/hf-4-6
branch: plan/hf-2
blocked_by: [HF-2.7, HF-3.6, HF-4.1, HF-4.2, HF-4.3, HF-4.4, HF-4.5, HF-4.7, HF-4.8, HF-4.9, HF-4.10]
specs: []
created: 2026-10-31
updated: "2026-10-31"
order: 6
started: "2026-10-31"
---

# HF-4.6 Tests: full gates, e2e web smoke, API and worker boot

Plan: [HF-4](./plan)

## Goal

The whole repo passes its full gates, the API and worker boot, and the web smoke runs end to end
against the Go API; every bug found is a fix phase.

## Spec

The whole spec.

## Files owned

- Modify: `scripts/e2e-web/**`, test files only. Implementation code: never; each bug becomes
  `pnpm task fix HF-4.6 "<wrong behaviour>" --area <area> --test "<command>"`.

## Steps

1. `pnpm install && pnpm generate && pnpm typecheck:all && pnpm gen:check`.
2. Dev stack up, `pnpm --filter api db:migrate`, `pnpm --filter api seed` (and `seed:demo`),
   `pnpm test:api`.
3. Boot `pnpm --filter api dev` and the worker; `pnpm --filter web dev`; `pnpm e2e:web` (email OTP
   through Mailpit, onboarding, discover, like a demo member that likes back, match, chat message
   in realtime, settings, support, admin sign-in with TOTP, admin users, reports queue).
4. Mobile: typecheck only; note the dev client rebuild.

## Acceptance

- [ ] Every command passes, or each failure has a fix phase.

## Gates

- [ ] The commands of *Steps*.

## Notes

- Test stack (coordinator): never touch other projects' containers (laradock holds 5432 / 6379;
  heart-flint-platform owns the `heart-flint-*` container names). Use a throwaway stack named
  `go-ts-test-*` on free ports: Postgres `postgres:16-alpine` on 55432, MinIO on 59000 / 59001
  (bucket created with `mc`), Mailpit on 51025 / 58025; memory drivers, so no Redis. HF-2.7 writes
  `apps/api/scripts/test-stack.sh` (up / down / env) and `apps/api/.env.test.example`; later test
  phases reuse them. Stop the stack at the end (`down`), volumes included.

## Log

- 2026-10-31 waiting for HF-4.7 too
- 2026-10-31 waiting for HF-4.8 too
- 2026-10-31 waiting for HF-4.9 too
- 2026-10-31 waiting for HF-4.10 too
- 2026-10-31 todo → in-progress (task/hf-4-6)
