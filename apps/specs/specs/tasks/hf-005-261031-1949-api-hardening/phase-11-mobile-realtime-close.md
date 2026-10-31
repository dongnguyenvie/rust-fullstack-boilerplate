---
title: "HF-5.11 Mobile: realtime close codes and reconnect"
id: HF-5.11
kind: phase
plan: HF-5
status: done
area: mobile
model: haiku
brainstorm: no
priority: P0
owner: task/hf-5-11
branch: plan/hf-5
blocked_by: [HF-5.8]
specs: [ENG-36, ENG-37, ENG-81, ENG-91, ENG-102, ENG-103, ENG-350, ENG-352, ENG-355, ENG-471, ENG-474, ENG-480, ENG-484, ENG-486, ENG-488, ENG-510, ENG-517, ENG-567, ENG-569, ENG-571]
created: 2026-10-31
updated: "2026-10-31"
order: 11
started: "2026-10-31"
finished: "2026-10-31"
minutes: 4
---

# HF-5.11 Mobile: realtime close codes and reconnect

Plan: [HF-5](./plan)

## Goal

The mobile realtime client reacts to the close codes of D6 exactly as the web one (HF-5.10).

## Spec

ENG-37 (close codes from HF-5.1).

## Files owned

- Modify: the mobile realtime client (`grep -rln "WebSocket\|realtime" apps/mobile/src`), its i18n
  keys in EN and VI if a message is shown.

## Steps

1. Same mapping as HF-5.10: 4001 one refresh then sign-out; 4008 / 1001 reconnect and refetch;
   4029 stop; others backoff. Reconnect on app foreground stays.

## Acceptance

- [ ] Each close code has one branch; no reconnect loop on 4001 or 4029.

## Gates

- [ ] `pnpm gates:mobile`. Before done: `git merge plan/hf-5`, run it again.

## Notes

- Sign-in screens: add EN/VI copy for IDENTITY_IN_USE (a Facebook email matching an existing account, ACC-174) where the sign-in error is shown; today only settings/errors have it. (from HF-5.1)
- HF-5.11 did not do the item above: the sign-in screens are outside this phase's Files owned. Still open for a sign-in phase or a follow-up.

## Log

- 2026-10-31 todo → in-progress (task/hf-5-11)
- 2026-10-31 in-progress → done (task/hf-5-11) in 4m: Mobile realtime client (apps/mobile/src/core/api/realtime.ts) maps the ENG-37 close codes: 4001 refreshes once and reconnects, a second 4001 signs out; 4008 reconnects at once and refetches; 4029 stops reconnecting until the app comes to the foreground; 1001 and other closes reconnect with backoff. Foreground AppState retries a pending or blocked connect. gates:mobile passes after merging plan/hf-5.
