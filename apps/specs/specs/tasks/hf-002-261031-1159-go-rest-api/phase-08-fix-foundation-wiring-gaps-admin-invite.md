---
title: "HF-2.8 Fix: Foundation wiring gaps: admin invite mail is plain text (module/admin/module.go TODO HF-2.4, use the admin-invite template), the appconfig maintenance / force-update gate is not installed on the /v1 group (APP-25, APP-26; appconfig.Module.Gate in internal/app/http.go), component/push Message lacks channelId / priority / ttl / collapseId and Sender has no receipts call (CHA-116, NTF-3)"
id: HF-2.8
kind: phase
plan: HF-2
status: todo
area: api
model: sonnet
brainstorm: no
priority: P0
owner:
branch:
blocked_by: []
fixes: HF-2.7
specs: []
created: 2026-10-31
updated: 2026-10-31
order: 8
---

# HF-2.8 Fix: Foundation wiring gaps: admin invite mail is plain text (module/admin/module.go TODO HF-2.4, use the admin-invite template), the appconfig maintenance / force-update gate is not installed on the /v1 group (APP-25, APP-26; appconfig.Module.Gate in internal/app/http.go), component/push Message lacks channelId / priority / ttl / collapseId and Sender has no receipts call (CHA-116, NTF-3)

Plan: [HF-2](./plan) · found by [HF-2.7](./phase-07-tests-foundation)

## Bug

- Failing test: pnpm --filter api typecheck
- Expected: <!-- what the spec / test expects -->
- Actual: <!-- what happens instead (error, wrong value) -->

## Files owned

- Modify: <!-- the implementation files the fix touches; not the tests -->

## Steps

1. Reproduce from the failing test above (read it; run only that test if it is quick).
2. Fix the implementation code, never the test; a wrong test goes in *Notes* for HF-2.7.

## Gates

- [ ] <!-- fast checks only (pnpm format, pnpm format:check (code only: markdown is formatted by hand), the typecheck of the app touched; pnpm lint:spec for spec changes, pnpm check:docs for doc changes); HF-2.7 reruns the tests -->

## Notes

## Log
