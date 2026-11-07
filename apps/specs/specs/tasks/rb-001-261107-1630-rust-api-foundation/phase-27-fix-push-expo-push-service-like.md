---
title: "RB-1.27 Fix: push: Expo push service like Go, drop FCM/APNs"
id: RB-1.27
kind: phase
plan: RB-1
status: todo
area: rust
model: sonnet
brainstorm: no
priority: P0
owner:
branch:
blocked_by: []
fixes: RB-1.20
specs: []
created: 2026-11-07
updated: 2026-11-07
order: 27
---

# RB-1.27 Fix: push: Expo push service like Go, drop FCM/APNs

Plan: [RB-1](./plan) · found by [RB-1.20](./phase-20-tests)

## Bug

- Failing test: <!-- the failing test: file and name, or the command -->
- Expected: rb_infra_push has an expo driver over reqwest with the Go request shape, batching, ticket and receipt handling and error mapping (read apps/api/component/push/expo/expo.go), plus the log driver for offline/tests; rb_app builds it like apps/api/internal/app/deps.go (expo with EXPO_ACCESS_TOKEN, empty token allowed as in Go); FCM/APNs code, the a2 pin and PUSH_PROVIDER removed from config, .env.example and drivers
- Actual: rb_infra_push sends through FCM / APNs picked by PUSH_PROVIDER, but the Go API sends through the Expo push service with EXPO_ACCESS_TOKEN (apps/api/component/push/expo), and the mobile app registers Expo push tokens: FCM/APNs drivers and PUSH_PROVIDER

## Files owned

- Modify: <!-- the implementation files the fix touches; not the tests -->

## Steps

1. Reproduce from the failing test above (read it; run only that test if it is quick).
2. Fix the implementation code, never the test; a wrong test goes in *Notes* for RB-1.20.
3. A failure caused by the environment (a missing generated file, a service not running) is not this
   bug: rebuild it and say so in *Notes*.

## Gates

- [ ] <!-- fast checks only (`pnpm gates:rust`); RB-1.20 reruns the tests -->

## Notes

## Log
