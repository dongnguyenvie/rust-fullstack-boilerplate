---
title: "HF-2.6 Tests: Go API unit and HTTP tests, boots"
id: HF-2.6
kind: phase
plan: HF-2
status: todo
area: test
model: sonnet
brainstorm: no
priority: P0
owner:
branch:
blocked_by: [HF-2.1, HF-2.2, HF-2.3, HF-2.4, HF-2.5]
specs: []
created: 2026-10-31
updated: 2026-10-31
order: 6
---

# HF-2.6 Tests: Go API unit and HTTP tests, boots

Plan: [HF-2](./plan)

## Goal

The Go API has tests for its components and its main flows, boots against the dev stack, and every
bug found is a fix phase.

## Spec

Rules of `accounts.md`, `admin.md`, `app-settings.md`, `notifications.md` covered below.

## Files owned

- Create: `apps/api-go/**/*_test.go`, `apps/api-go/internal/testutil/**`.
- Modify: `apps/api-go/package.json` (`test`, `test:http` scripts). Implementation code: never;
  each bug becomes `pnpm task fix HF-2.6 "<wrong behaviour>" --area api --test "<command>"`.

## Steps

1. Shared contract suites, one per interface, run against every implementation:
   `cache` (ttl expiry, overwrite after expiry, delete, incr, copy semantics, ctx cancel),
   `pubsub`, `queue` (retry with backoff, delay, schedule, shutdown), `ratelimit`, `hasher`,
   `tokenprovider`.
2. Biz unit tests with fakes for auth (OTP request / verify / rate limit, refresh rotation, max
   sessions), users (delete + restore + purge), admin (password + TOTP, permission denied).
3. HTTP tests on the huma API with a real Postgres (`docker compose -f docker-compose.dev.yml up -d`,
   `pnpm --filter api-go db:migrate`, `pnpm --filter api-go seed`): sign-in by email OTP with the
   stub mail, `/v1/me`, admin sign-in, support request, presign upload (MinIO).
4. Boot: `pnpm --filter api-go dev`, `curl /healthz`, `/openapi.yaml`; stop it.
5. `go test -race ./...`.

## Acceptance

- [ ] `go test -race ./...` passes, or every failure has a fix phase.

## Gates

- [ ] The five commands in [HF-2](./plan) *Gates of every API phase*, then `go test -race ./...`.

## Notes

## Log
