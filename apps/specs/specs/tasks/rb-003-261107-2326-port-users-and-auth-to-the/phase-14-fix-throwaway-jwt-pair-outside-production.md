---
title: "RB-3.14 Fix: throwaway JWT pair outside production"
id: RB-3.14
kind: phase
plan: RB-3
status: todo
area: rust
model: haiku
brainstorm: no
priority: P1
owner:
branch:
blocked_by: []
fixes: RB-3.10
specs: [ACC-1, ACC-30, ACC-90, ACC-100, ENG-580, ENG-592]
created: 2026-11-08
updated: 2026-11-08
order: 14
---

# RB-3.14 Fix: throwaway JWT pair outside production

Plan: [RB-3](./plan) · found by [RB-3.10](./phase-10-tests-a-users-and-auth-contract)

## Bug

- Failing test: boot with JWT_PRIVATE_KEY and JWT_PUBLIC_KEY empty, POST /v1/auth/email-otp/verify signs in
- Expected: both keys empty outside production: a throwaway pair is made at boot (apps/api/internal/config/security.go throwawayJWTPair; rb_infra_security::generate_key_pair exists but nothing calls it)
- Actual: Rust boots without JWT keys outside production (MissingKeys), so sign-in answers 500 'JWT_PRIVATE_KEY is not set'; Go makes a throwaway RS256 pair when both keys are empty: tokens() in crates/app/src/drivers.rs returns MissingKeys; sign-in fails 500 INTERNAL

## Files owned

- Modify: <!-- the implementation files the fix touches; not the tests -->

## Steps

1. Reproduce from the failing test above (read it; run only that test if it is quick).
2. Fix the implementation code, never the test; a wrong test goes in *Notes* for RB-3.10.
3. A failure caused by the environment (a missing generated file, a service not running) is not this
   bug: rebuild it and say so in *Notes*.

## Gates

- [ ] <!-- fast checks only (`pnpm gates:rust`); RB-3.10 reruns the tests -->

## Notes

## Log
