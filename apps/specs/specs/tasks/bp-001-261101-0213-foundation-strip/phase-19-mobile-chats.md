---
title: "BP-1.19 Mobile: members and chats demo, calls out"
id: BP-1.19
kind: phase
plan: BP-1
status: done
area: mobile
model: sonnet
brainstorm: no
priority: P0
owner: Nolan
branch: task/bp-1-19
blocked_by: [BP-1.18, BP-1.25]
specs: []
created: 2026-11-01
updated: "2026-11-01"
order: 19
started: "2026-11-01"
finished: "2026-11-01"
minutes: 3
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

- Shipped: chat is text + photo only (voice, GIF, icebreakers, confirm-send, match open/close, call UI and `@/features/calls` imports gone; `closeConversation` keys on conversation or member id). Conversation header menu = Block / Report (`SafetyMenu`, `useSafetyFlow`). New `features/members` + `app/members/` (search, paged `members`, Message → `createConversation` → chat); entry is a button on the Chats tab header.
- Edits outside "Files owned", needed to wire the above: `src/core/navigation/routes.ts` (`routes.members`), `src/i18n/en.ts` / `vi.ts` (`members` namespace). Not done: `app/_layout.tsx` has no `<Stack.Screen name="members" />` (works with defaults; add it for consistency).
- `pnpm gates:mobile` is red only outside this ticket: `typecheck` and `lint:unused` fail in `features/photos`, `safety` (contacts), `subscriptions` (BP-1.20); `check:i18n` fails on web files (BP-1.14..17). Chat and members have no errors in typecheck, lint:unused, check:structure, check:api:mobile, mobile lint:i18n, lint:names, format:check.
- `SafetyTarget` still carries `matchId` (BP-1.20 removes it).
- Tests needed: unit `use-members` paging/query reset; unit `conversations-store` `closeConversation` by member id; integration members → Message → conversation opens.

## Log

- 2026-11-01 todo → in-progress (Nolan)
- 2026-11-01 in-progress → done (Nolan) in 3m: Mobile chat trimmed to text+photo, calls/voice/GIF/icebreakers/match out; members directory + Message added. Gates red only outside ticket (BP-1.20 photos/safety/subscriptions, web i18n).
