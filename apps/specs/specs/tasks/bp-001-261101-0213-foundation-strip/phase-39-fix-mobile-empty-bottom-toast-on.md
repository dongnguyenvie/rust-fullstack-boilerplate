---
title: "BP-1.39 Fix: mobile: empty bottom toast on sign-in"
id: BP-1.39
kind: phase
plan: BP-1
status: done
area: mobile
model: haiku
brainstorm: no
priority: P0
owner: Nolan
branch: task/bp-1-39
blocked_by: []
fixes: BP-1.36
specs: []
created: 2026-11-01
updated: "2026-11-01"
order: 39
started: "2026-11-01"
minutes: 1
finished: "2026-11-01"
---

# BP-1.39 Fix: mobile: empty bottom toast on sign-in

Plan: [BP-1](./plan) · found by [BP-1.36](./phase-36-tests-mobile-sim)

## Bug

- Failing test: <!-- the failing test: file and name, or the command -->
- Expected: no empty toast; warnings silenced or the cycle removed
- Actual: Sign-in screen still shows an empty white bottom toast (yellow ! and X, no text) after BP-1.38; not the app ToastProvider; likely a dev overlay for the require-cycle warnings (core/session <-> core/api/client, refresh): blank white toast with yellow ! covers the Send code area until dismissed

## Files owned

- Modify: `apps/mobile/src/core/session/**`, `apps/mobile/src/core/api/client*` and their direct importers (break the require cycle: move the shared token/refresh accessor into a small leaf module both import, or inject the session getter into the client). No behaviour change.

## Steps

1. Reproduce from the failing test above (read it; run only that test if it is quick).
2. Fix the implementation code, never the test; a wrong test goes in *Notes* for BP-1.36.
3. A failure caused by the environment (a missing generated file, a service not running) is not this
   bug: rebuild it and say so in *Notes*.

## Gates

- [ ] `pnpm gates:mobile`
- [ ] Verify on the simulator (this ticket includes it): rebuild/launch the dev client, open sign-in, Metro shows no "Require cycle" warning and no empty toast; sign in once still works. Same simulator rules as BP-1.36 (memory_pressure >= 50% free, reuse a booted simulator, clean up after).

## Notes

## Log

- 2026-11-01 todo → in-progress (Nolan)
- 2026-11-01 in-progress → blocked (Nolan): Require cycle broken (client.ts, refresh.ts import session/device and session/store leaves; barrel drops two unused exports); gates:mobile pass. Left: simulator verification (Metro shows no Require cycle warning, no empty toast, sign-in works), not run on this shared machine. Tests needed: none.
- 2026-11-01 blocked → done (Nolan): verified by BP-1.40 on simulator
