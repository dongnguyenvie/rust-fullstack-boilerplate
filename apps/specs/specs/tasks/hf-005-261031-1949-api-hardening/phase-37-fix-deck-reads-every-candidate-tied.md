---
title: "HF-5.37 Fix: Deck reads every candidate tied in the jitter band"
id: HF-5.37
kind: phase
plan: HF-5
status: in-progress
area: api
model: opus
brainstorm: no
priority: P0
owner: task/hf-5-37
branch: plan/hf-5
blocked_by: []
fixes: HF-5.29
specs: [ENG-36, ENG-37, ENG-81, ENG-91, ENG-102, ENG-103, ENG-350, ENG-352, ENG-355, ENG-471, ENG-474, ENG-480, ENG-484, ENG-486, ENG-488, ENG-510, ENG-517, ENG-567, ENG-569, ENG-571]
created: 2026-10-31
updated: "2026-10-31"
order: 37
started: "2026-10-31"
started_at: "2026-10-31T16:23:18.392Z"
---

# HF-5.37 Fix: Deck reads every candidate tied in the jitter band

Plan: [HF-5](./plan) · found by [HF-5.29](./phase-29-tests)

## Bug

- Failing test: load rerun in HF-5.29 Notes: bench load -kind deck -c 10,200 on 20k demo members + 5k members at one point (cluster drivers)
- Expected: deck answers within the 15 s deadline at c=200 with throughput at least the review's ~80 rps; a single request well under 1 s
- Actual: The deck reads every candidate tied inside the distance-jitter band: with 5 000 members at one point among 25 000 (the review's load shape), one deck request runs ~50 users candidate pages of 100 (each a haversine sort of all 25k rows, 15-35 ms) plus ~50 rounds of profiles / discovery_preferences / matches / swipes reads, 2.5 s alone; under load c=10 p50 4.2 s (2 rps) and c=200 every request ends 503 at the 15 s deadline (review before HF-5.15: ~80 rps, p50 2.29 s). Viewers away from the crowd answer in ~52 ms. Bound the reads per request when distances tie (e.g. a per-request row budget, or a keyset that stops once a page is full and the blur cannot reorder past the page), keeping DIS-10 order and DIS-3 exactness.: single request 2.5 s; c=10 2 rps p50 4.2 s; c=200 200/200 503 TEMPORARILY_UNAVAILABLE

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

- 2026-10-31 todo → in-progress (task/hf-5-37)
