---
title: "RB-4.13 Fix: Align admin schemas with the Go contract"
id: RB-4.13
kind: phase
plan: RB-4
status: todo
area: rust
model: haiku
brainstorm: no
priority: P1
owner:
branch:
blocked_by: []
fixes: RB-4.6
specs: [ADM-1, ADM-4, ADM-15, ADM-40, ACC-80, APP-8]
created: 2026-11-08
updated: 2026-11-08
order: 13
---

# RB-4.13 Fix: Align admin schemas with the Go contract

Plan: [RB-4](./plan) · found by [RB-4.6](./phase-06-tests-a-admin-contract-parity-with)

## Bug

- Failing test: pnpm check:rust-contract: admin entries (GET /v1/admin/metrics params, schema AdminUserDetail, AdminUserSections, UserListItem, MemberStatusChoice, AuditEntry)
- Expected: 0 admin differences in check:rust-contract
- Actual: admin operations differ from the Go contract in schema details: metrics query nullable array, AdminUserDetail.sections (AdminUserSections ref), UserListItem.status (plain string in Go, MemberStatusChoice ref in Rust), AuditEntry before/after type, OKOutputBody missing: 7 admin differences (the campaigns, push-token and marketing ones belong to RB-5)

## Files owned

- Modify: <!-- the implementation files the fix touches; not the tests -->

## Steps

1. Reproduce from the failing test above (read it; run only that test if it is quick).
2. Fix the implementation code, never the test; a wrong test goes in *Notes* for RB-4.6.
3. A failure caused by the environment (a missing generated file, a service not running) is not this
   bug: rebuild it and say so in *Notes*.

## Gates

- [ ] <!-- fast checks only (`pnpm gates:rust`); RB-4.6 reruns the tests -->

## Notes

## Log
