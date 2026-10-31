---
title: "HF-3.8 Fix: Spec chat.md still describes GraphQL subscriptions; the new operations setConversationViewing and matchConversation have no rule"
id: HF-3.8
kind: phase
plan: HF-3
status: done
area: spec
model: sonnet
brainstorm: no
priority: P0
owner: task/hf-3-8
branch: plan/hf-2
blocked_by: []
fixes: HF-3.6
specs: []
created: 2026-10-31
updated: "2026-10-31"
order: 8
started: "2026-10-31"
finished: "2026-10-31"
---

# HF-3.8 Fix: Spec chat.md still describes GraphQL subscriptions; the new operations setConversationViewing and matchConversation have no rule

Plan: [HF-3](./plan) · found by [HF-3.6](./phase-06-tests-dating)

## Bug

- Failing test: <!-- the failing test: file and name, or the command -->
- Expected: chat.md describes the realtime events on /v1/realtime (ENG-37 envelope) and the two new operations, same IDs reworded in place, new rules on the next free numbers
- Actual: subscription wording and no rule for setConversationViewing / matchConversation (HF-3.3 Notes)

## Files owned

- Modify: <!-- the implementation files the fix touches; not the tests -->

## Steps

1. Reproduce from the failing test above (read it; run only that test if it is quick).
2. Fix the implementation code, never the test; a wrong test goes in *Notes* for HF-3.6.

## Gates

- [ ] <!-- fast checks only (pnpm format, pnpm format:check (code only: markdown is formatted by hand), the typecheck of the app touched; pnpm lint:spec for spec changes, pnpm check:docs for doc changes); HF-3.6 reruns the tests -->

## Notes

- Coordinator: read the Notes of `phase-03-chats-calls.md` and the Go code in `apps/api/module/chats`
  and `module/realtime` for the facts. Owned: `apps/specs/specs/heart-flint/chat.md`, and in
  `matching.md` / `notifications.md` only subscription wording. Gates: `pnpm lint:spec`,
  `pnpm check:docs`.

## Log

- 2026-10-31 todo → in-progress (task/hf-3-8)
- 2026-10-31 in-progress → done (task/hf-3-8): chat.md: subscriptions reworded as /v1/realtime events (ENG-38), CHA-121 setConversationViewing, CHA-122 matchConversation; matching.md and notifications.md subscription wording
