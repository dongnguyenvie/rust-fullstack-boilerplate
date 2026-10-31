---
title: "HF-4.11 Fix: API CORS rejects the web and mobile clients' x-platform / x-device-id headers: every browser call to the API is blocked"
id: HF-4.11
kind: phase
plan: HF-4
status: in-progress
area: api
model: haiku
brainstorm: no
priority: P0
owner: task/hf-4-11
branch: plan/hf-2
blocked_by: []
fixes: HF-4.6
specs: []
created: 2026-10-31
updated: "2026-10-31"
order: 11
started: "2026-10-31"
---

# HF-4.11 Fix: API CORS rejects the web and mobile clients' x-platform / x-device-id headers: every browser call to the API is blocked

Plan: [HF-4](./plan) · found by [HF-4.6](./phase-06-tests)

## Bug

- Failing test: pnpm e2e:web (without E2E_NO_CORS=1)
- Expected: OPTIONS /v1/* from an allowed origin with Access-Control-Request-Headers x-platform,x-device-id answers them in Access-Control-Allow-Headers (or the clients stop sending them: apps/web/app/core/session/device.ts, apps/mobile/src/core/session/device.ts)
- Actual: Access-Control-Allow-Headers is only Authorization, Content-Type, Accept, Accept-Language, X-Request-Id; Chrome blocks GET /v1/app/status and the OTP request, no sign-in possible

## Files owned

- Modify: <!-- the implementation files the fix touches; not the tests -->

## Steps

1. Reproduce from the failing test above (read it; run only that test if it is quick).
2. Fix the implementation code, never the test; a wrong test goes in *Notes* for HF-4.6.

## Gates

- [ ] <!-- fast checks only (pnpm format, pnpm format:check (code only: markdown is formatted by hand), the gates of the app touched: api `pnpm check:go` (pnpm --filter api format:check, lint, typecheck, check:structure, check:openapi, check:enums, check:user-data, check:migrations), web `pnpm --filter web check-types` and `pnpm check:api:web`, mobile `pnpm --filter mobile typecheck` and `pnpm check:api:mobile`; pnpm lint:spec for spec changes, pnpm check:docs for doc changes); HF-4.6 reruns the tests -->

## Notes

## Log

- 2026-10-31 todo → in-progress (task/hf-4-11)
