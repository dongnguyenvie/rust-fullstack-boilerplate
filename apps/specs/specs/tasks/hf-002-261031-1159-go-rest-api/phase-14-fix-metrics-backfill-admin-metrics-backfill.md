---
title: "HF-2.14 Fix: Metrics backfill (admin.metrics.backfill, ADM-42) is never enqueued when daily_metrics is empty at start-up"
id: HF-2.14
kind: phase
plan: HF-2
status: done
area: api
model: sonnet
brainstorm: no
priority: P0
owner: task/hf-2-14
branch: plan/hf-2
blocked_by: []
fixes: HF-2.7
specs: []
created: 2026-10-31
updated: "2026-10-31"
order: 14
started: "2026-10-31"
finished: "2026-10-31"
---

# HF-2.14 Fix: Metrics backfill (admin.metrics.backfill, ADM-42) is never enqueued when daily_metrics is empty at start-up

Plan: [HF-2](./plan) · found by [HF-2.7](./phase-07-tests-foundation)

## Bug

- Failing test: cd apps/api && HF_HTTP_TESTS=1 go test ./internal/app -run TestMetricsBackfillIsQueuedOnEmptyTable (needs scripts/test-stack.sh up)
- Expected: start-up on an empty daily_metrics queues one 90-day backfill (rows appear)
- Actual: daily_metrics stays empty after 20s

## Files owned

- Modify: <!-- the implementation files the fix touches; not the tests -->

## Steps

1. Reproduce from the failing test above (read it; run only that test if it is quick).
2. Fix the implementation code, never the test; a wrong test goes in *Notes* for HF-2.7.

## Gates

- [ ] <!-- fast checks only (pnpm format, pnpm format:check (code only: markdown is formatted by hand), the typecheck of the app touched; pnpm lint:spec for spec changes, pnpm check:docs for doc changes); HF-2.7 reruns the tests -->

## Notes

## Log

- 2026-10-31 todo → in-progress (task/hf-2-14)
- 2026-10-31 in-progress → done (task/hf-2-14): admin Module.Jobs enqueues admin.metrics.backfill (90 days, job id admin-metrics-backfill-initial) when daily_metrics is empty; TestMetricsBackfillIsQueuedOnEmptyTable passes. Files: module/admin/module.go, storage/audit_metrics.go.
