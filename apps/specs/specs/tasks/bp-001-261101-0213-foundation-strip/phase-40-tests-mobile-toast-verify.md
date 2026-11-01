---
title: "BP-1.40 Tests: verify sign-in toast gone on simulator"
id: BP-1.40
kind: phase
plan: BP-1
status: done
area: mobile
model: sonnet
brainstorm: no
priority: P0
owner: Nolan
branch: task/bp-1-40
blocked_by: []
specs: []
created: 2026-11-01
updated: "2026-11-01"
order: 40
started: "2026-11-01"
finished: "2026-11-01"
minutes: 7
---

# BP-1.40 Tests: verify sign-in toast gone on simulator

Plan: [BP-1](./plan)

## Goal

Confirm on the simulator that BP-1.39 (require cycle broken) removed the empty toast on sign-in. This is a TEST phase: the simulator is required and allowed on 04 lap-m2, overriding the run-notes line about implementation phases.

## Files owned

- Modify: this phase file (Notes). A one-line fix in `apps/mobile` is allowed if the warning text points straight at it; otherwise file a fix phase.

## Steps

1. Precheck `memory_pressure | tail -1` >= 50% free, `df -g /` >= 15 GB; reuse a booted simulator, never boot a second one.
2. API test stack (`apps/api/scripts/test-stack.sh`), `pnpm --filter mobile ios` (Metro on a free port != 8081).
3. Open sign-in: Metro log has no "Require cycle" warning and no empty toast shows; if any LogBox warning appears, tap it and copy its full text into Notes.
4. Sign in once with email OTP (Mailpit) to Home.
5. Stop Metro, app, test stack; leave the simulator as found.

## Acceptance

- [x] No empty toast and no require-cycle warning on sign-in; sign-in reaches Home.

## Gates

- [x] `pnpm gates:mobile` on the merged state.

## Notes

Verified on iPhone 17 Pro simulator (API test stack on 7101, Metro on 8090, `expo run:ios`): Metro log has no "Require cycle" warning (grep count 0), no LogBox warning, the sign-in screen showed no toast. Email OTP (code from Mailpit) then first-name onboarding reached Home ("Hi, Nolan"). Only the expo-router invalid package.json WARN and RN ImageBackground / shadow ADVICE appeared. Simulator shut down, Metro, API and test stack stopped. No fix needed. Tests needed: none.

## Log

- 2026-11-01 todo → in-progress (Nolan)
- 2026-11-01 in-progress → done (Nolan) in 7m: Simulator verify: no require-cycle warning, no toast on sign-in, OTP sign-in reaches Home
