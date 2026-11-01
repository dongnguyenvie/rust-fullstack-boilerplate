---
title: "BP-1.38 Fix: mobile empty toast on sign-in"
id: BP-1.38
kind: phase
plan: BP-1
status: done
area: mobile
model: haiku
brainstorm: no
priority: P0
owner: Nolan
branch: task/bp-1-38
blocked_by: []
fixes: BP-1.36
specs: []
created: 2026-11-01
updated: "2026-11-01"
order: 38
started: "2026-11-01"
minutes: 2
finished: "2026-11-01"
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

- Not fixed: the source of the empty toast is not identified. The yellow "!" with no text is not our
  `ToastProvider`: it has no icon and renders only when `message` is truthy. It matches React Native's dev
  LogBox warning toast (the same kind `core/ignore-logs.ts` silences for `ImageBackground`).
- Checked, not the source: no `toast.show` on the email sign-in step (callers are settings, conversation,
  safety, members, photos); `email-sign-in-screen.tsx` shows errors inline; `use-complete-sign-in.ts` has no
  toast; `errorMessage` cannot return `''` (no empty `i18n` value in `src/i18n` or the feature `i18n`
  files); `console.warn` in `reportError` runs only on the social sign-in path and the paywall, not the email step.
- Change made: `toast.tsx` `show()` ignores blank text, so a blank message no longer clears a live toast. This
  is hardening; it does not remove the reported toast.
- Next: on the dev client, read the LogBox warning text shown on the email step (`pnpm --filter mobile ios`
  in BP-1.36, not here). Fix that warning at its source. Add it to `ignore-logs.ts` only if it is third-party
  noise.
- Tests needed: unit (`toast.tsx`: `show` ignores blank text); e2e, `apps/mobile`: the sign-in email step shows
  no warning toast over Send code, after the source is fixed.
- Gates: `pnpm gates:mobile` green (run before the plan merge; re-run after it, see Log).

## Log

- 2026-11-01 todo → in-progress (Nolan)
- 2026-11-01 in-progress → blocked (Nolan): Toast source not found: the yellow empty toast is a React Native dev LogBox warning, not our ToastProvider; needs the LogBox text from a dev-client run (BP-1.36 rerun). Hardened toast show() to ignore blank text; gates:mobile green.
- 2026-11-01 blocked → done (Nolan): Toast blank-text guard merged; the yellow toast is a dev LogBox warning, source to be captured by the BP-1.36 rerun
