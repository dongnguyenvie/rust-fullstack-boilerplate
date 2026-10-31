---
title: "HF-3.7 Fix: Spec DIS-38 still describes Redis allowance windows and TEMPORARILY_UNAVAILABLE; Go counts allowances from swipes rows under the swiper lock"
id: HF-3.7
kind: phase
plan: HF-3
status: done
area: spec
model: haiku
brainstorm: no
priority: P0
owner: task/hf-3-7
branch: plan/hf-2
blocked_by: []
fixes: HF-3.6
specs: []
created: 2026-10-31
updated: "2026-10-31"
order: 7
started: "2026-10-31"
finished: "2026-10-31"
---

# HF-3.7 Fix: Spec DIS-38 still describes Redis allowance windows and TEMPORARILY_UNAVAILABLE; Go counts allowances from swipes rows under the swiper lock

Plan: [HF-3](./plan) · found by [HF-3.6](./phase-06-tests-dating)

## Bug

- Failing test: none; this is a spec finding, not a failing test. Reproduced by reading the Go code: `apps/api/module/swipes/biz/swipe.go` (`reserve`, inside `InSwiperLock`) and `biz/limits.go` count allowances from the `swipes` rows, and no Redis or `TEMPORARILY_UNAVAILABLE` path exists in `apps/api/module/swipes`.
- Expected: DIS-30..41 describe the row-counted allowances; DIS-38 reworded
- Actual: DIS-38 names a Redis outage path that no longer exists (HF-3.2 Notes)

## Files owned

- Modify: `apps/specs/specs/heart-flint/discovery.md` (DIS-37, DIS-38 reworded in place, same IDs; the `TEMPORARILY_UNAVAILABLE` row of the error table removed)

## Steps

1. Reproduce from the failing test above (read it; run only that test if it is quick).
2. Fix the implementation code, never the test; a wrong test goes in *Notes* for HF-3.6.

## Gates

- [x] `pnpm lint:spec` (0 duplicates, 0 prefix errors)
- [x] `pnpm check:docs` (0 doc anchors checked, all resolve)
- [x] `pnpm format` / `pnpm format:check` not run: markdown is formatted by hand and no code changed

## Notes

- DIS-37 also described Redis counters, so it was reworded with DIS-38 (same ID). DIS-38's `TEMPORARILY_UNAVAILABLE` (HTTP 503) rule is gone; the code itself stays in the generic set (ENG-52, ENG-96), which still lists it for other features.
- Out of scope here, still describing the old path (for the coordinator to route): `apps/specs/specs/heart-flint/web.md` WEB-44a (`TEMPORARILY_UNAVAILABLE` from `swipe` (DIS-38)); `apps/web/app/features/discover/composables/use-deck.ts:216` comment; `apps/web/i18n` and `apps/mobile` copy keyed on it is generic and can stay.
- No implementation code changed: the Go behaviour is the reference for the spec.

## Log

- 2026-10-31 todo → in-progress (task/hf-3-7)
- 2026-10-31 in-progress → done (task/hf-3-7): DIS-37 and DIS-38 reworded in place to describe allowances counted from swipes rows under the swiper lock; TEMPORARILY_UNAVAILABLE row removed from the discovery error table; lint:spec and check:docs pass
