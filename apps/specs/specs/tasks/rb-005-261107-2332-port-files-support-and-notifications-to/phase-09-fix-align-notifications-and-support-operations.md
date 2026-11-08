---
title: "RB-5.9 Fix: Align notifications and support operations with the Go contract"
id: RB-5.9
kind: phase
plan: RB-5
status: todo
area: rust
model: sonnet
brainstorm: no
priority: P1
owner:
branch:
blocked_by: []
fixes: RB-5.6
specs: [ENG-342, APP-15, NTF-1, NTF-7, MKT-1, MKT-7]
created: 2026-11-08
updated: 2026-11-08
order: 9
---

# RB-5.9 Fix: Align notifications and support operations with the Go contract

Plan: [RB-5](./plan) · found by [RB-5.6](./phase-06-tests-a-files-support-notifications-contract)

## Bug

- Failing test: apps/rust-api tools/check_contract › check:rust-contract
- Expected: 0 differing operations for the 24 files, support and notifications operations
- Actual: check:rust-contract differs from Go on files/support/notifications operations: differs: GET /v1/admin/campaigns/{id}/preview params; POST /v1/admin/campaigns/{id}/test-send ok; GET /v1/admin/support-requests params; POST /v1/marketing-email-unsubscriptions ok; POST and DELETE /v1/push-tokens ok; schemas RegisterPushTokenInputBody, UpdateNotificationPreferencesInputBody

## Files owned

- Modify: <!-- the implementation files the fix touches; not the tests -->

## Steps

1. Reproduce from the failing test above (read it; run only that test if it is quick).
2. Fix the implementation code, never the test; a wrong test goes in *Notes* for RB-5.6.
3. A failure caused by the environment (a missing generated file, a service not running) is not this
   bug: rebuild it and say so in *Notes*.

## Gates

- [ ] <!-- fast checks only (`pnpm gates:rust`); RB-5.6 reruns the tests -->

## Notes

## Log
