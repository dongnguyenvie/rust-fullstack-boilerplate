---
title: "BP-1.37 Fix: mobile Members safe area and header inset"
id: BP-1.37
kind: phase
plan: BP-1
status: done
area: mobile
model: sonnet
brainstorm: no
priority: P0
owner: Nolan
branch: task/bp-1-37
blocked_by: []
fixes: BP-1.36
specs: []
created: 2026-11-01
updated: "2026-11-01"
order: 37
started: "2026-11-01"
finished: "2026-11-01"
minutes: 1
---

# BP-1.37 Fix: mobile Members safe area and header inset

Plan: [BP-1](./plan) · found by [BP-1.36](./phase-36-tests-mobile-sim)

## Bug

- Failing test: simulator smoke: Chats -> add-member -> Members with a second member
- Expected: search below status bar, list below header, row and Message button tappable
- Actual: Members screen list renders under the header and rows are untappable; search field sits under the status bar: row blurred behind header, untappable; search overlaps status bar/dynamic island

## Files owned

- Modify: `apps/mobile/app/members/_layout.tsx`, `apps/mobile/app/members/index.tsx`, `apps/mobile/src/features/members/screens/members-screen.tsx` (safe-area / header inset; compare with a working stack screen such as chats). Shared layout components only if the cause is there; say so in Notes.

## Steps

1. Reproduce from the failing test above (read it; run only that test if it is quick).
2. Fix the implementation code, never the test; a wrong test goes in *Notes* for BP-1.36.
3. A failure caused by the environment (a missing generated file, a service not running) is not this
   bug: rebuild it and say so in *Notes*.

## Gates

- [ ] `pnpm gates:mobile` (no simulator; BP-1.36 reruns the smoke)

## Notes

Coordinator: likely a transparent/blurred header (headerTransparent or headerBlurEffect) without `contentInsetAdjustmentBehavior="automatic"` / header-height padding, and a search bar placed outside the safe area. Also check whether `apps/mobile/.gitignore` should exist (BP-1.36 saw it untracked after `expo run:ios`); if Expo generated it and the root .gitignore already covers `.expo/`, leave it out and say so.

## Log

- 2026-11-01 todo → in-progress (Nolan)
- 2026-11-01 in-progress → done (Nolan) in 1m: Members screen is one FlatList (search as header) with contentInsetAdjustmentBehavior=automatic, no SafeAreaView; apps/mobile/.gitignore left out (root covers .expo). Tests needed: BP-1.36 simulator rerun.
