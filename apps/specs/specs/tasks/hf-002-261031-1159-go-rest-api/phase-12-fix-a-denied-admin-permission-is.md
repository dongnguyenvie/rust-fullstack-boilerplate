---
title: "HF-2.12 Fix: A denied admin permission is not written to the audit log as permission_denied (ADM-6, ADM-15): middleware.RequirePermission only returns PERMISSION_REQUIRED"
id: HF-2.12
kind: phase
plan: HF-2
status: done
area: api
model: sonnet
brainstorm: no
priority: P0
owner: task/hf-2-12
branch: plan/hf-2
blocked_by: []
fixes: HF-2.7
specs: []
created: 2026-10-31
updated: "2026-10-31"
order: 12
started: "2026-10-31"
finished: "2026-10-31"
---

# HF-2.12 Fix: A denied admin permission is not written to the audit log as permission_denied (ADM-6, ADM-15): middleware.RequirePermission only returns PERMISSION_REQUIRED

Plan: [HF-2](./plan) · found by [HF-2.7](./phase-07-tests-foundation)

## Bug

- Failing test: cd apps/api && HF_HTTP_TESTS=1 go test ./internal/app -run TestPermissionDeniedIsAudited (needs scripts/test-stack.sh up)
- Expected: a permission_denied audit row with actor and required permission after a 403
- Actual: audit log has no permission_denied row

## Files owned

- Modify: <!-- the implementation files the fix touches; not the tests -->

## Steps

1. Reproduce from the failing test above (read it; run only that test if it is quick).
2. Fix the implementation code, never the test; a wrong test goes in *Notes* for HF-2.7.

## Gates

- [ ] <!-- fast checks only (pnpm format, pnpm format:check (code only: markdown is formatted by hand), the typecheck of the app touched; pnpm lint:spec for spec changes, pnpm check:docs for doc changes); HF-2.7 reruns the tests -->

## Notes

## Log

- 2026-10-31 todo → in-progress (task/hf-2-12)
- 2026-10-31 in-progress → done (task/hf-2-12): middleware.BindDenialAudit (bound in app deps) makes RequirePermission/GinRequirePermission write a permission_denied audit row (actor, operation, required perms) on every 403; TestPermissionDeniedIsAudited passes. TestAdminSignInFlow fails with a 500 on OTP request, unrelated (not touched).
