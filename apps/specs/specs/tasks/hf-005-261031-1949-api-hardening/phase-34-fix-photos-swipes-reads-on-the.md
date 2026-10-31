---
title: "HF-5.34 Fix: photos swipes_reads on the use-case style"
id: HF-5.34
kind: phase
plan: HF-5
status: done
area: api
model: haiku
brainstorm: no
priority: P0
owner: task/hf-5-34
branch: plan/hf-5
blocked_by: []
fixes: HF-5.29
specs: [ENG-36, ENG-37, ENG-81, ENG-91, ENG-102, ENG-103, ENG-350, ENG-352, ENG-355, ENG-471, ENG-474, ENG-480, ENG-484, ENG-486, ENG-488, ENG-510, ENG-517, ENG-567, ENG-569, ENG-571]
created: 2026-10-31
updated: "2026-10-31"
order: 34
started: "2026-10-31"
finished: "2026-10-31"
minutes: 3
---

# HF-5.34 Fix: photos swipes_reads on the use-case style

Plan: [HF-5](./plan) · found by [HF-5.29](./phase-29-tests)

## Bug

- Failing test: pnpm --filter api typecheck
- Expected: go build ./... passes on plan/hf-5
- Actual: photos: biz/swipes_reads.go and port/swipes_reads.go (added by HF-5.16 on the old photos Service) do not compile after HF-5.18 removed Service: module/photos/biz/swipes_reads.go:7: undefined: Service

## Files owned

- Modify: <!-- the implementation files the fix touches; not the tests -->

## Steps

0. Exact fix: rewrite `apps/api/module/photos/biz/swipes_reads.go` as a use-case struct
   `ApprovedCounts` (`NewApprovedCounts(store VisiblePhotosStore, d Deps)`, `Run(ctx, userIDs)`) like
   `biz/matches_reads.go` `BlurPreviews`, and make `port/swipes_reads.go` (and any module-root
   `swipes_reads.go`) call it the way `port/matches_reads.go` calls `BlurPreviews`. No other file.
1. Reproduce from the failing test above (read it; run only that test if it is quick).
2. Fix the implementation code, never the test; a wrong test goes in *Notes* for HF-5.29.
3. A failure caused by the environment (a missing generated file, a service not running) is not this
   bug: rebuild it and say so in *Notes*.

## Gates

- [ ] <!-- fast checks only (`pnpm gates:api`); HF-5.29 reruns the tests -->

## Notes

## Log

- 2026-10-31 todo → in-progress (task/hf-5-34)
- 2026-10-31 in-progress → done (task/hf-5-34) in 3m: photos swipes_reads on the use-case style (ApprovedCounts), adapter field in port.go; gates:api green
