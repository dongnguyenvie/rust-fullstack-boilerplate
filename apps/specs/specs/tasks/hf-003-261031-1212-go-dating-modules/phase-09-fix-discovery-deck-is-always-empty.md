---
title: "HF-3.9 Fix: Discovery deck is always empty: Viewer scans to_json arrays into jsonStrings, which gorm cannot parse (store.go:90 'unsupported data type: &[]'), so every member sees no cards"
id: HF-3.9
kind: phase
plan: HF-3
status: done
area: api
model: sonnet
brainstorm: no
priority: P0
owner: task/hf-3-9
branch: plan/hf-2
blocked_by: []
fixes: HF-3.6
specs: []
created: 2026-10-31
updated: "2026-10-31"
order: 9
started: "2026-10-31"
finished: "2026-10-31"
---

# HF-3.9 Fix: Discovery deck is always empty: Viewer scans to_json arrays into jsonStrings, which gorm cannot parse (store.go:90 'unsupported data type: &[]'), so every member sees no cards

Plan: [HF-3](./plan) · found by [HF-3.6](./phase-06-tests-dating)

## Bug

- Failing test: cd apps/api && eval "$(scripts/test-stack.sh env)" && HF_HTTP_TESTS=1 go test -race -count=1 ./internal/app/ -run TestDeckShowsEligibleCandidatesOnly
- Expected: Ben (opposite gender, in range, 2 approved photos) is in Ana's /v1/discovery/deck cards
- Actual: cards is [] and exhausted true; log: failed to parse field: InterestedIn, error: unsupported data type: &[]

## Files owned

- Modify: <!-- the implementation files the fix touches; not the tests -->

## Steps

1. Reproduce from the failing test above (read it; run only that test if it is quick).
2. Fix the implementation code, never the test; a wrong test goes in *Notes* for HF-3.6.

## Gates

- [ ] <!-- fast checks only (pnpm format, pnpm format:check (code only: markdown is formatted by hand), the typecheck of the app touched; pnpm lint:spec for spec changes, pnpm check:docs for doc changes); HF-3.6 reruns the tests -->

## Notes

## Log

- 2026-10-31 todo → in-progress (task/hf-3-9)
- 2026-10-31 in-progress → done (task/hf-3-9): jsonStrings (discovery Viewer) lacked driver.Valuer, so GORM's schema parser rejected the slice field; added Value() (never nil). Checked other custom types: chats Ints and discovery pgArray already have Valuer; no other slice fields are scanned by GORM. TestDeckShowsEligibleCandidatesOnly passes; Go gates pass.
