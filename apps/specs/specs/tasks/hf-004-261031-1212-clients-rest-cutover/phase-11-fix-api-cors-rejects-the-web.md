---
title: "HF-4.11 Fix: API CORS rejects the web and mobile clients' x-platform / x-device-id headers: every browser call to the API is blocked"
id: HF-4.11
kind: phase
plan: HF-4
status: done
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
finished: "2026-10-31"
---

# HF-4.11 Fix: API CORS rejects the web and mobile clients' x-platform / x-device-id headers: every browser call to the API is blocked

Plan: [HF-4](./plan) · found by [HF-4.6](./phase-06-tests)

## Bug

- Failing test: pnpm e2e:web (without E2E_NO_CORS=1)
- Expected: OPTIONS /v1/* from an allowed origin with Access-Control-Request-Headers x-platform,x-device-id answers them in Access-Control-Allow-Headers (or the clients stop sending them: apps/web/app/core/session/device.ts, apps/mobile/src/core/session/device.ts)
- Actual: Access-Control-Allow-Headers is only Authorization, Content-Type, Accept, Accept-Language, X-Request-Id; Chrome blocks GET /v1/app/status and the OTP request, no sign-in possible

## Files owned

- Modify: `apps/api/middleware/cors.go` (allowed request headers: adds X-Device-Id, X-Platform, X-App-Version)
- Add: `apps/api/middleware/cors_test.go` (OPTIONS preflight proof: device headers allowed; unknown origin rejected)

## Steps

1. Reproduce from the failing test above (read it; run only that test if it is quick).
2. Fix the implementation code, never the test; a wrong test goes in *Notes* for HF-4.6.

## Gates

- [x] `pnpm format` / `pnpm format:check` pass; `pnpm lint:names` passes
- [x] api `pnpm check:go` passes (format:check, lint, typecheck, check:structure, check:openapi, check:enums, check:user-data, check:migrations)
- [x] Proof: `go test ./middleware/ -run CORS` (OPTIONS preflight from an allowed origin answers 204 with the device headers in Access-Control-Allow-Headers; an unlisted origin gets no CORS headers)
- [ ] HF-4.6 reruns the e2e web tests without E2E_NO_CORS=1

## Notes

- Root cause: `middleware/cors.go` hard-coded the preflight `Access-Control-Allow-Headers` list
  (Authorization, Content-Type, Accept, Accept-Language, X-Request-Id). The web client
  (`deviceHeaders()`: `x-device-id`, `x-platform`) and the mobile client (`getClientHeaders()`:
  `x-device-id`, `x-platform`, `x-app-version`) send headers outside that list, so the browser
  blocked every call. The clients were left unchanged.
- Allowed request headers now: Authorization, Content-Type, Accept, Accept-Language, X-Request-Id,
  X-Device-Id, X-Platform, X-App-Version. Origins still come only from CORS_ALLOWED_ORIGINS.
- Branch note: the ticket header says `branch: plan/hf-2`; the brief said `plan/hf-4`, which does
  not exist. `plan/hf-2` was merged.

## Log

- 2026-10-31 todo → in-progress (task/hf-4-11)
- 2026-10-31 in-progress → done (task/hf-4-11): Preflight now allows X-Device-Id, X-Platform, X-App-Version (CORS middleware, origins unchanged); go test proof added
