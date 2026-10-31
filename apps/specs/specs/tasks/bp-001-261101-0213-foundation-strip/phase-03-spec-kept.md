---
title: "BP-1.3 Spec: kept modules trimmed, conversation gate and member directory rules"
id: BP-1.3
kind: phase
plan: BP-1
status: todo
area: spec
model: opus
brainstorm: no
priority: P0
owner:
branch:
blocked_by: [BP-1.1]
specs: []
created: 2026-11-01
updated: 2026-11-01
order: 3
---

# BP-1.3 Spec: kept modules trimmed, conversation gate and member directory rules

Plan: [BP-1](./plan)

## Goal

Spec of every kept borderline module matches the decisions in plan BP-1 *Design*: cut rules are withdrawn stubs, new rules for the conversation gate (chats) and the member directory (accounts/users) exist, so API phases cite them.

## Spec

ENG-531, ENG-540, ENG-562.

## Files owned

- Modify: `chat.md`, `moderation.md`, `subscriptions.md`, `safety.md`, the photos spec file, `accounts.md`, `notifications.md`, `admin.md` under `apps/specs/specs/boilerplate/`.
- Not owned: `_index.md`, `engineering.md` (BP-1.2).

## Steps

1. For each file, withdraw rules of cut features as `| XYZ-19 | (withdrawn) |` (calls, voice, GIFs, icebreakers, match-opened conversations, spam classifier; screening, selfie verification; tiers perks, promo, invite, referral, consumables, ledger; contact blocking, offensive-send; blur copies, profile video; birthday, gender, interestedIn, location, underage, passports, dating onboarding steps; dating NTF types; admin metrics/sections of removed modules). Never renumber kept rules.
2. New rules (next free number above the stubs): chats — conversations open through `ConversationGate.CanMessage(from, to)`; default binding allows unless either blocked the other; `POST /v1/conversations {memberId}` opens or returns the 1-1 conversation; refused → `CHAT_NOT_ALLOWED`. Accounts — `GET /v1/members` member directory: ACTIVE members except self and blocked both ways, cursor paged, newest first, fields id, name, first photo url (if any). Subscriptions — one generic `PREMIUM` entitlement from store products mapped in config. Photos — member gallery: own upload / list / delete / reorder, read another member's gallery (not when blocked).
3. Write the chosen IDs in Notes so API phases can cite them.

Always: commit on `task/bp-1-3` as you go (`<area>: <what>`, last line `BP-1.3`), merge `origin/plan/bp-1` (never rebase) before the final gate, push the branch `task/bp-1-3` to origin (never `plan/bp-1` / `master`). Placeholders only, no real tests (owner rule): a test you would write becomes a named skipped stub next to the code (Go `t.Skip("test ticket: <scenario>")`, TS `it.todo("<scenario>")`) and a line under *Tests needed* in Notes.

## Acceptance

- [ ] Every cut rule is a stub; new rules listed in Notes with IDs.

## Gates

- [ ] `pnpm gates:spec`, `pnpm format:check`.

## Notes

## Log
