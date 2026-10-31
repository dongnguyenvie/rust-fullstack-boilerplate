---
title: "HF-2.13 Fix: Admin account changes are audited after the change commits, not in the same transaction (accounts.go record after store call): a failed audit write leaves an unaudited change"
id: HF-2.13
kind: phase
plan: HF-2
status: done
area: api
model: sonnet
brainstorm: no
priority: P0
owner: task/hf-2-13
branch: plan/hf-2
blocked_by: []
fixes: HF-2.7
specs: []
created: 2026-10-31
updated: "2026-10-31"
order: 13
started: "2026-10-31"
finished: "2026-10-31"
---

# HF-2.13 Fix: Admin account changes are audited after the change commits, not in the same transaction (accounts.go record after store call): a failed audit write leaves an unaudited change

Plan: [HF-2](./plan) · found by [HF-2.7](./phase-07-tests-foundation)

## Bug

- Failing test: cd apps/api && go test ./module/admin/biz -run TestAccountChangeFailsWhenAuditCannotBeWritten
- Expected: the change and its audit row commit together; a failed audit write fails the change
- Actual: SetRole returns success with the role changed and no audit row

## Files owned

- Modify: <!-- the implementation files the fix touches; not the tests -->

## Steps

1. Reproduce from the failing test above (read it; run only that test if it is quick).
2. Fix the implementation code, never the test; a wrong test goes in *Notes* for HF-2.7.

## Gates

- [ ] <!-- fast checks only (pnpm format, pnpm format:check (code only: markdown is formatted by hand), the typecheck of the app touched; pnpm lint:spec for spec changes, pnpm check:docs for doc changes); HF-2.7 reruns the tests -->

## Notes

## Log

- 2026-10-31 todo → in-progress (task/hf-2-13)
- 2026-10-31 in-progress → done (task/hf-2-13): Account changes and their audit row now commit in one transaction (dbtx ctx tx, audit postgres Writer joins it, admin Store.InTx via Deps.Tx); a failed audit write fails the change.
