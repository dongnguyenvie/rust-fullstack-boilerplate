---
title: "RB-1.32 Fix: SMTP mailer drops custom headers"
id: RB-1.32
kind: phase
plan: RB-1
status: todo
area: rust
model: haiku
brainstorm: no
priority: P0
owner:
branch:
blocked_by: []
fixes: RB-1.31
specs: []
created: 2026-11-07
updated: 2026-11-07
order: 32
---

# RB-1.32 Fix: SMTP mailer drops custom headers

Plan: [RB-1](./plan) · found by [RB-1.31](./phase-31-tests-infra-checks)

## Bug

- Failing test: crates/infra/mailer/src/lib.rs › smtp_carries_custom_headers
- Expected: headers set on Message appear in the built SMTP message
- Actual: SmtpMailer::build drops Message.headers, so custom headers never reach the wire: build() ignores Message.headers; none are present

## Files owned

- Modify: <!-- the implementation files the fix touches; not the tests -->

## Steps

1. Reproduce from the failing test above (read it; run only that test if it is quick).
2. Fix the implementation code, never the test; a wrong test goes in *Notes* for RB-1.31.
3. A failure caused by the environment (a missing generated file, a service not running) is not this
   bug: rebuild it and say so in *Notes*.

## Gates

- [ ] <!-- fast checks only (`pnpm gates:rust`); RB-1.31 reruns the tests -->

## Notes

## Log
