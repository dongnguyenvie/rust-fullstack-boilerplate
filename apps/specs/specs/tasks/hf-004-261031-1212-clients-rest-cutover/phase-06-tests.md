---
title: "HF-4.6 Tests: full gates, e2e web smoke, API and worker boot"
id: HF-4.6
kind: phase
plan: HF-4
status: done
area: test
model: sonnet
brainstorm: no
priority: P0
owner: task/hf-4-6
branch: plan/hf-2
blocked_by: [HF-2.7, HF-3.6, HF-4.1, HF-4.2, HF-4.3, HF-4.4, HF-4.5, HF-4.7, HF-4.8, HF-4.9, HF-4.10, HF-4.11, HF-4.12]
specs: []
created: 2026-10-31
updated: "2026-10-31"
order: 6
started: "2026-10-31"
rerun: yes
finished: "2026-10-31"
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

- Run report (2026-10-31, go-ts-test stack, API 7101, web 3101):
  - `pnpm install` pass; `pnpm generate` pass; `pnpm typecheck:all` pass; `pnpm gen:check` pass (97/97).
  - `pnpm test:api` pass; `pnpm --filter api test:http` pass.
  - Migrations and `pnpm --filter api seed` pass; `seed:demo` FAIL (HF-4.12). API (`cmd/api`) and
    worker (`cmd/worker`, schedules only with the memory queue) boot: pass.
  - `pnpm --filter web dev` boots; `pnpm e2e:web` FAIL as shipped (HF-4.11: API CORS blocks
    `x-platform` / `x-device-id`). With `E2E_NO_CORS=1` (Chromium `--disable-web-security`, a knob to
    remove once HF-4.11 lands) it passes: 52 pages, 0 failed.
  - Smoke covers: public pages; email OTP through Mailpit (mail rendered and delivered), consent,
    member and admin page walk; admin sign-in with TOTP, admin users and reports queue pages; REST
    flow with two members (OTP, ACTIVE, two approved photo rows), discovery deck, B likes A, A likes
    back = match, `match.created` on `/v1/realtime` to the first liker (MAT-40), chat message A to B
    delivered over the socket and in history, `/v1/me`, `/v1/discovery-settings`, support request.
    Not covered: the demo member that likes back (seed:demo broken, HF-4.12); swipe, chat and
    onboarding clicks in the browser UI (selectors); mobile is typecheck only (in `typecheck:all`;
    the dev client needs no rebuild from this phase).
  - Stack and servers stopped (`test-stack.sh down`).

## Log

- 2026-10-31 waiting for HF-4.7 too
- 2026-10-31 waiting for HF-4.8 too
- 2026-10-31 waiting for HF-4.9 too
- 2026-10-31 waiting for HF-4.10 too
- 2026-10-31 todo → in-progress (task/hf-4-6)
- 2026-10-31 in-progress → blocked (task/hf-4-6): waiting for HF-4.11
- 2026-10-31 waiting for HF-4.12 too
- 2026-10-31 blocked → in-progress (task/hf-4-6)
- 2026-10-31 in-progress → done (task/hf-4-6): Rerun after HF-4.11/4.12, go-ts-test stack, API 7101, web 3101. seed:demo pass (200 demo members). pnpm e2e:web pass without E2E_NO_CORS (knob removed from smoke.mjs and README): 52 pages 0 failed, plus REST flow (OTP, match, realtime chat, support, admin TOTP); first cold run had 1 page fail, 2 reruns clean (dev-server warm-up). pnpm typecheck:all pass; pnpm test:api pass; pnpm format:check pass. Stack and servers stopped.
