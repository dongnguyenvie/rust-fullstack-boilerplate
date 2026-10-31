---
title: "HF-5.38 Fix: Bound the Top Picks compute"
id: HF-5.38
kind: phase
plan: HF-5
status: done
area: api
model: sonnet
brainstorm: no
priority: P0
owner: task/hf-5-38
branch: plan/hf-5
blocked_by: [HF-5.37]
fixes: HF-5.29
specs: [ENG-36, ENG-37, ENG-81, ENG-91, ENG-102, ENG-103, ENG-350, ENG-352, ENG-355, ENG-471, ENG-474, ENG-480, ENG-484, ENG-486, ENG-488, ENG-510, ENG-517, ENG-567, ENG-569, ENG-571]
created: 2026-10-31
updated: "2026-10-31"
order: 38
started: "2026-10-31"
finished: "2026-10-31"
minutes: 2
---

# HF-5.38 Fix: Bound the Top Picks compute

Plan: [HF-5](./plan) · found by [HF-5.29](./phase-29-tests)

## Bug

- Failing test: load rerun in HF-5.29 Notes: 40 concurrent first GET /v1/discovery/top-picks on 25k members
- Expected: a first Top Picks call stays well under the deadline under a burst (e.g. p50 < 1 s at 40 concurrent viewers)
- Actual: Top Picks are computed in the request on a viewer's first call of the day: ~1.42 s per viewer on 25 000 candidates (HF-5.15 measured 0.4 s on 20k), and a burst of 40 fresh viewers answers p50 9.4 s, max 9.5 s, close to the 15 s request deadline; a larger morning burst would time out and load the database for every other request. Bound it: compute in the daily batch (or a background job on first call answering an empty / pending state), cap the candidates scored, or serialise per viewer.: 1.42 s alone; 40 concurrent fresh viewers p50 9.4 s

## Files owned

- Modify: <!-- the implementation files the fix touches; not the tests -->

## Steps

1. Reproduce from the failing test above (read it; run only that test if it is quick).
2. Fix the implementation code, never the test; a wrong test goes in *Notes* for HF-5.29.
3. A failure caused by the environment (a missing generated file, a service not running) is not this
   bug: rebuild it and say so in *Notes*.

## Gates

- [ ] <!-- fast checks only (`pnpm gates:api`); HF-5.29 reruns the tests -->

## Notes

## Log

- 2026-10-31 todo → in-progress (task/hf-5-38)
- 2026-10-31 in-progress → done (task/hf-5-38) in 2m: On-demand Top Picks bounded: 2 in-request slots per process, nearest 5 pages (5k) scanned, busy callers get empty set + one-viewer batch job; daily batch unchanged; DIS-123 updated. Load rerun left to HF-5.29.
