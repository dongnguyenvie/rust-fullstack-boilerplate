---
title: "BP-1.36 Tests: mobile dev client rebuild + simulator smoke"
id: BP-1.36
kind: phase
plan: BP-1
status: todo
area: mobile
model: sonnet
brainstorm: no
priority: P0
owner:
branch:
blocked_by: []
specs: []
created: 2026-11-01
updated: 2026-11-01
order: 36
---

# BP-1.36 Tests: mobile dev client rebuild + simulator smoke

Plan: [BP-1](./plan)

## Goal

The mobile dev client is rebuilt on the stripped `plan/bp-1` and a simulator smoke of the kept flows passes (left over from BP-1.34, which skipped it for low RAM).

## Files owned

- Modify: this phase file (Notes: results, bugs). No app code; a bug becomes a fix phase via `pnpm task fix BP-1.36 ...`.
- Not owned: everything else.

## Steps

1. Precheck with `memory_pressure | tail -1` (macOS reclaims inactive/compressed pages, so `vm_stat` free pages understate it): system-wide free >= 50% (about 8 GB of 16) and `df -g /` >= 15 GB. Coordinator measured 60% free, 59 GB disk on 2026-11-01. If short, report BLOCKED with the numbers; never kill other projects' processes or containers.
2. Simulators ARE allowed on this machine (04 lap-m2, Xcode installed). If a simulator is already Booted, reuse it (install onto it), never boot a second one, never shut down or erase it. Metro on a port other than 8081 if 8081 is taken.
3. Start the API test stack (`apps/api/scripts/test-stack.sh`) for the backend; stop it when done.
4. `pnpm --filter mobile ios` (dev client rebuild, ENG-535) pointed at that API.
5. Smoke: sign in (email OTP sandbox / Mailpit) -> onboarding name -> Home -> Members -> open a chat and send a message -> Gallery upload -> Paywall renders (free vs premium) -> report/block a member. Screenshot each step into the scratch folder, not the repo.
6. Clean up: stop Metro, test stack and the app; leave the simulator as you found it.

## Acceptance

- [ ] Dev client builds and launches on the simulator.
- [ ] Each smoke step passes, or has a fix phase filed with expected/actual.

## Gates

- [ ] `pnpm gates:mobile` green on the merged state.

## Notes

## Log
