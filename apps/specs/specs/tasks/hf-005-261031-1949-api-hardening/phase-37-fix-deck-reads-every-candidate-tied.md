---
title: "HF-5.37 Fix: Deck reads every candidate tied in the jitter band"
id: HF-5.37
kind: phase
plan: HF-5
status: done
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
finished: "2026-10-31"
minutes: 9
---

# HF-5.37 Fix: Deck reads every candidate tied in the jitter band

Plan: [HF-5](./plan) · found by [HF-5.29](./phase-29-tests)

## Bug

- Failing test: load rerun in HF-5.29 Notes: bench load -kind deck -c 10,200 on 20k demo members + 5k members at one point (cluster drivers)
- Expected: deck answers within the 15 s deadline at c=200 with throughput at least the review's ~80 rps; a single request well under 1 s
- Actual: The deck reads every candidate tied inside the distance-jitter band: with 5 000 members at one point among 25 000 (the review's load shape), one deck request runs ~50 users candidate pages of 100 (each a haversine sort of all 25k rows, 15-35 ms) plus ~50 rounds of profiles / discovery_preferences / matches / swipes reads, 2.5 s alone; under load c=10 p50 4.2 s (2 rps) and c=200 every request ends 503 at the 15 s deadline (review before HF-5.15: ~80 rps, p50 2.29 s). Viewers away from the crowd answer in ~52 ms. Bound the reads per request when distances tie (e.g. a per-request row budget, or a keyset that stops once a page is full and the blur cannot reorder past the page), keeping DIS-10 order and DIS-3 exactness.: single request 2.5 s; c=10 2 rps p50 4.2 s; c=200 200/200 503 TEMPORARILY_UNAVAILABLE

## Files owned

- Modify: `apps/api/module/users/port/discovery_reads.go`, `apps/api/module/users/storage/discovery_reads.go`,
  `apps/api/module/discovery/biz/deck_order.go`, `apps/api/module/discovery/biz/candidates.go`,
  `apps/api/module/discovery/biz/top_picks_maker.go`

## Steps

1. Reproduce from the failing test above (read it; run only that test if it is quick).
2. Fix the implementation code, never the test; a wrong test goes in *Notes* for HF-5.29.
3. A failure caused by the environment (a missing generated file, a service not running) is not this
   bug: rebuild it and say so in *Notes*.

## Gates

- [x] `pnpm gates:api` (after `git merge plan/hf-5`); HF-5.29 reruns the tests and the load

## Notes

- Cause: a deck bucket read the users scan nearest first (keyset `(nearest_km, id)`) and settled a
  read row only once its blurred distance was below `(1 − J/2) ×` the nearest unread km. Rows
  that tie on distance (5 000 at one point, 0 km from a viewer in the crowd) never fall below that
  bound, so the bucket read the whole tie group, 100 rows at a time, each page a full haversine
  sort plus one round of exclusions / profiles / photos / plan reads.
- Fix: the scan orders by the blurred nearest distance itself. `usersport.DiscoveryBlur{Seed, Low,
  Jitter}` makes the users storage compute `nearest_km × (Low + Jitter × u)`, with `u` from
  `md5(seed || id)` as `dayJitter` computes it, and page on the keyset `(order_km, id)`
  (`DiscoveryCandidate.OrderKm`, `DiscoveryCursor{OrderKm, ID}`). A candidate's deck distance is
  never below its nearest one, so every unread row ranks after the page's last row, and a bucket
  settles every pooled row at or before `(last.OrderKm, last.ID)`. Ties page by id like any other
  key, so a bucket reads about one page (`max(40, 4 × need)` rows) whatever the crowd. DIS-10
  order is unchanged and exact (same blur, same id tie-break); DIS-3 and the other `keep` rules
  still run on every page. Top Picks keeps the nearest-first scan (`Blur` nil; HF-5.38).
- Go's `blurred` now writes `km × (blurLow + float64(J × u))`, so the explicit conversion stops a
  fused multiply-add and Go rounds each step as the float8 SQL does. Manual check on a throwaway
  Postgres 16 (`go-ts-hf5-37-pg`, port 55437, since removed): 2 000 random (id, km) rows gave the
  same float in SQL and Go. 6 000 members (3 000 at the viewer's point, 2 000 tied at 5 km)
  paged in strict `(order_km, id)` order with no duplicates and Go == SQL on every key. The first
  page of 40 came back in 22 ms, every key 0, all settled.
- No contract change (D9.1); no spec rule changes (DIS-10 describes the order, not the scan). The
  HF-5.15 decision's "read nearest first until no unread row can pass a read one" is superseded:
  recorded with `pnpm task decide`.

## Log

- 2026-10-31 todo → in-progress (task/hf-5-37)
- 2026-10-31 in-progress → done (task/hf-5-37) in 9m: deck buckets scan in blurred order (usersport.DiscoveryBlur, keyset (order_km, id)), so distance ties cost one page; DIS-10 order exact, Go and SQL keys identical; gates:api green after merging plan/hf-5
