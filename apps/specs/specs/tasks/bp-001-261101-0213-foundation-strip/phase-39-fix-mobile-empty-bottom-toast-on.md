---
title: "BP-1.39 Fix: mobile: empty bottom toast on sign-in"
id: BP-1.39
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
order: 39
---

# BP-1.39 Fix: mobile: empty bottom toast on sign-in

Plan: [BP-1](./plan) · found by [BP-1.36](./phase-36-tests-mobile-sim)

## Bug

- Failing test: <!-- the failing test: file and name, or the command -->
- Expected: no empty toast; warnings silenced or the cycle removed
- Actual: Sign-in screen still shows an empty white bottom toast (yellow ! and X, no text) after BP-1.38; not the app ToastProvider; likely a dev overlay for the require-cycle warnings (core/session <-> core/api/client, refresh): blank white toast with yellow ! covers the Send code area until dismissed

## Files owned

- Modify: <!-- the implementation files the fix touches; not the tests -->

## Steps

1. Reproduce from the failing test above (read it; run only that test if it is quick).
2. Fix the implementation code, never the test; a wrong test goes in *Notes* for BP-1.36.
3. A failure caused by the environment (a missing generated file, a service not running) is not this
   bug: rebuild it and say so in *Notes*.

## Gates

- [ ] <!-- fast checks only (`pnpm gates:mobile`); BP-1.36 reruns the tests -->

## Notes

## Log
