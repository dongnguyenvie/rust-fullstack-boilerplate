---
title: "HF-2.7 Tests: Go API foundation unit and HTTP tests, boots"
id: HF-2.7
kind: phase
plan: HF-2
status: done
area: test
model: sonnet
brainstorm: no
priority: P0
owner: task/hf-2-7
branch: plan/hf-2
blocked_by: [HF-2.1, HF-2.2, HF-2.3, HF-2.4, HF-2.5, HF-2.6, HF-2.8, HF-2.9, HF-2.10, HF-2.11, HF-2.12, HF-2.13, HF-2.14]
specs: []
created: 2026-10-31
updated: "2026-10-31"
order: 7
started: "2026-10-31"
rerun: yes
finished: "2026-10-31"
---

# HF-2.7 Tests: Go API foundation unit and HTTP tests, boots

Plan: [HF-2](./plan)

## Goal

The Go API has tests for its components and its main flows, boots against the dev stack, and every
bug found is a fix phase.

## Spec

Rules of `accounts.md`, `admin.md`, `app-settings.md`, `notifications.md` covered below (the
dating modules are tested in HF-3.6).

## Files owned

- Create: `apps/api/**/*_test.go`, `apps/api/internal/testutil/**`.
- Modify: `apps/api/package.json` (`test`, `test:http` scripts). Implementation code: never;
  each bug becomes `pnpm task fix HF-2.7 "<wrong behaviour>" --area api --test "<command>"`.

## Steps

1. Shared contract suites, one per interface, run against every implementation:
   `cache` (ttl expiry, overwrite after expiry, delete, incr, copy semantics, ctx cancel),
   `pubsub`, `queue` (retry with backoff, delay, schedule, shutdown), `ratelimit`, `hasher`,
   `tokenprovider`.
2. Biz unit tests with fakes for auth (OTP request / verify / rate limit, refresh rotation, max
   sessions), users (delete + restore + purge), admin (password + TOTP, permission denied).
3. HTTP tests on the huma API with a real Postgres (`docker compose -f docker-compose.dev.yml up -d`,
   `pnpm --filter api db:migrate`, `pnpm --filter api seed`): sign-in by email OTP with the
   stub mail, `/v1/me`, admin sign-in, support request, presign upload (MinIO).
4. Boot: `pnpm --filter api dev`, `curl /healthz`, `/openapi.yaml`; stop it.
5. `go test -race ./...`.

## Acceptance

- [ ] `go test -race ./...` passes, or every failure has a fix phase.

## Gates

- [ ] The gates in [HF-2](./plan) *Gates of every API phase* (with the HF-2.6 checks), then
      `go test -race ./...`.

## Notes

- Test stack (coordinator): never touch other projects' containers (laradock holds 5432 / 6379;
  heart-flint-platform owns the `heart-flint-*` container names). Use a throwaway stack named
  `go-ts-test-*` on free ports: Postgres `postgres:16-alpine` on 55432, MinIO on 59000 / 59001
  (bucket created with `mc`), Mailpit on 51025 / 58025; memory drivers, so no Redis. HF-2.7 writes
  `apps/api/scripts/test-stack.sh` (up / down / env) and `apps/api/.env.test.example`; later test
  phases reuse them. Stop the stack at the end (`down`), volumes included.

- From HF-2.5 (coordinator), check and turn into fix phases if they differ from REF: audit rows are
  written after the change commits, not in the same transaction (`audit.Writer` has no tx);
  `permission_denied` is not audited by `middleware.RequirePermission`; the metrics backfill
  (`admin.metrics.backfill`) is never enqueued on an empty table.

## Log

- 2026-10-31 waiting for HF-2.8 too
- 2026-10-31 waiting for HF-2.9 too
- 2026-10-31 waiting for HF-2.10 too
- 2026-10-31 waiting for HF-2.11 too
- 2026-10-31 todo → in-progress (task/hf-2-7)
- 2026-10-31 in-progress → blocked (task/hf-2-7): waiting for HF-2.12
- 2026-10-31 waiting for HF-2.13 too
- 2026-10-31 waiting for HF-2.14 too
- 2026-10-31 blocked → in-progress (task/hf-2-7)
- 2026-10-31 in-progress → done (task/hf-2-7): Contract suites (cache, pubsub, queue, ratelimit, hasher, tokenprovider), biz unit tests, HTTP tests on real Postgres/MinIO/Mailpit (OTP sign-in, admin, support, upload, backfill, permission audit), boot; go test -race ./... and test:http green after HF-2.12/13/14
