---
title: "HF-5.36 Fix: Sign-out closes only that session's sockets"
id: HF-5.36
kind: phase
plan: HF-5
status: done
area: api
model: sonnet
brainstorm: no
priority: P0
owner: task/hf-5-36
branch: plan/hf-5
blocked_by: []
fixes: HF-5.29
specs: [ENG-36, ENG-37, ENG-81, ENG-91, ENG-102, ENG-103, ENG-350, ENG-352, ENG-355, ENG-471, ENG-474, ENG-480, ENG-484, ENG-486, ENG-488, ENG-510, ENG-517, ENG-567, ENG-569, ENG-571]
created: 2026-10-31
updated: "2026-10-31"
order: 36
started: "2026-10-31"
finished: "2026-10-31"
minutes: 2
---

# HF-5.36 Fix: Sign-out closes only that session's sockets

Plan: [HF-5](./plan) · found by [HF-5.29](./phase-29-tests)

## Bug

- Failing test: apps/api/internal/app/hardening_http_test.go › TestSignOutClosesSocketWith4001 (pnpm --filter api test:http)
- Expected: the signed-out session's socket closes with 4001, the member's other device's socket stays open
- Actual: Signing out one device closes every realtime socket of the member with 4001: module/realtime/listener.go maps authport.TopicSignedOut to CloseUser(userID), so the member's other devices, whose sessions are live, get 4001 (session ended) too. ENG-37 says the hub closes every socket of the signed-out session (ACC-37) and every socket of the member only on sign-out everywhere, ban, suspension or deletion. Carry the session id on the signed-out event and close only that session's sockets (the hub would need the session id per socket, e.g. from the token's sid).: both sockets close with 4001

## Files owned

- Modify: <!-- the implementation files the fix touches; not the tests -->

## Steps

1. Reproduce from the failing test above (read it; run only that test if it is quick).
2. Fix the implementation code, never the test; a wrong test goes in *Notes* for HF-5.29.
3. A failure caused by the environment (a missing generated file, a service not running) is not this
   bug: rebuild it and say so in *Notes*.

## Gates

- [ ] <!-- fast checks only (`pnpm gates:api`); HF-5.29 reruns the tests -->

## Notes

## Log

- 2026-10-31 todo → in-progress (task/hf-5-36)
- 2026-10-31 in-progress → done (task/hf-5-36) in 2m: auth.signedOut carries sessionId; hub tracks session per socket (Hub.CloseSession); realtime listener closes only that session's sockets with 4001. gates:api passes; test not run (HF-5.29 reruns).
