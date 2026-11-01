---
title: "BP-1.40 Tests: verify sign-in toast gone on simulator"
id: BP-1.40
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
order: 40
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

- [ ] No empty toast and no require-cycle warning on sign-in; sign-in reaches Home.

## Gates

- [ ] `pnpm gates:mobile` on the merged state.

## Notes

## Log
