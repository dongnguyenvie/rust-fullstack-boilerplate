---
title: "BP-1.19 Mobile: members and chats demo, calls out"
id: BP-1.19
kind: phase
plan: BP-1
status: todo
area: mobile
model: sonnet
brainstorm: no
priority: P0
owner:
branch:
blocked_by: [BP-1.18, BP-1.25]
specs: []
created: 2026-11-01
updated: "2026-11-01"
order: 19
---

# BP-1.19 Mobile: members and chats demo, calls out

Plan: [BP-1](./plan)

## Goal

Mobile members list and chats demo; calls are gone.

## Spec

BP-1.3 rules; `docs/new-project.md` §3.8, §3.9.

## Files owned

- Modify: `features/chat` (messages only), routes `chat/`, `(tabs)/chats`; create `features/members` + route `members/` (list, Message → open conversation).

## Steps

1. Merge `origin/plan/bp-1`; `pnpm install && pnpm generate`.
2. Keep realtime message/typing/read; drop call UI and LiveKit hooks.

Always: commit on `task/bp-1-19` as you go (`<area>: <what>`, last line `BP-1.19`), merge `origin/plan/bp-1` (never rebase) before the final gate, push the branch `task/bp-1-19` to origin (never `plan/bp-1` / `master`). Placeholders only, no real tests (owner rule): a test you would write becomes a named skipped stub next to the code (Go `t.Skip("test ticket: <scenario>")`, TS `it.todo("<scenario>")`) and a line under *Tests needed* in Notes.

## Acceptance

- [ ] Removed features gone; the demo screens render with the generated API hooks; no dead imports.

## Gates

- [ ] `pnpm gates:mobile`, `pnpm check:strip apps/mobile` (for owned paths).

## Notes

## Log
