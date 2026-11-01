---
title: "BP-1.38 Fix: mobile empty toast on sign-in"
id: BP-1.38
kind: phase
plan: BP-1
status: todo
area: mobile
model: haiku
brainstorm: no
priority: P0
owner:
branch:
blocked_by: []
fixes: BP-1.36
specs: []
created: 2026-11-01
updated: 2026-11-01
order: 38
---

# BP-1.38 Fix: mobile empty toast on sign-in

Plan: [BP-1](./plan) · found by [BP-1.36](./phase-36-tests-mobile-sim)

## Bug

- Failing test: simulator smoke: open sign-in
- Expected: no toast, or a toast with a localized message
- Actual: Empty warning toast with no text shows on the sign-in email step and covers Send code: yellow ! toast with no text over Send code until dismissed

## Files owned

- Modify: `apps/mobile/src/shared/components/toast.tsx` (never render a toast without a message) and the sign-in screen/hook that triggers it (`apps/mobile/src/features/auth/screens/email-sign-in-screen.tsx` or `use-complete-sign-in.ts`); a missing i18n key gets EN + VI.

## Steps

1. Reproduce from the failing test above (read it; run only that test if it is quick).
2. Fix the implementation code, never the test; a wrong test goes in *Notes* for BP-1.36.
3. A failure caused by the environment (a missing generated file, a service not running) is not this
   bug: rebuild it and say so in *Notes*.

## Gates

- [ ] `pnpm gates:mobile` (no simulator; BP-1.36 reruns the smoke)

## Notes

## Log
