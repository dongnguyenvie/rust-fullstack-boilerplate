---
title: "HF-5.10 Web: realtime close codes and reconnect"
id: HF-5.10
kind: phase
plan: HF-5
status: done
area: web
model: haiku
brainstorm: no
priority: P0
owner: task/hf-5-10
branch: plan/hf-5
blocked_by: [HF-5.8]
specs: [ENG-36, ENG-37, ENG-81, ENG-91, ENG-102, ENG-103, ENG-350, ENG-352, ENG-355, ENG-471, ENG-474, ENG-480, ENG-484, ENG-486, ENG-488, ENG-510, ENG-517, ENG-567, ENG-569, ENG-571]
created: 2026-10-31
updated: "2026-10-31"
order: 10
started: "2026-10-31"
finished: "2026-10-31"
minutes: 4
---

# HF-5.10 Web: realtime close codes and reconnect

Plan: [HF-5](./plan)

## Goal

The web realtime client reacts to the close codes of D6: refresh-then-reconnect or sign-out on 4001,
reconnect and refetch on 4008 and 1001, stop on 4029, backoff otherwise.

## Spec

ENG-37 (close codes from HF-5.1).

## Files owned

- Modify: the web realtime client (`grep -rln "WebSocket\|realtime" apps/web/app --include=*.ts`),
  its i18n keys in EN and VI if a message is shown.

## Steps

1. Read the client's close handler; map each code as above; 4001 tries one token refresh, then
   signs out on failure.
2. Refetch the open lists (conversations, matches) after a reconnect from 4008 / 1001.

## Acceptance

- [ ] Each close code has one branch; no reconnect loop on 4001 or 4029.

## Gates

- [ ] `pnpm gates:web`. Before done: `git merge plan/hf-5`, run it again.

## Notes

- Sign-in screens: add EN/VI copy for IDENTITY_IN_USE (a Facebook email matching an existing account, ACC-174) where the sign-in error is shown; today only settings/errors have it. (from HF-5.1)

## Log

- 2026-10-31 todo → in-progress (task/hf-5-10)
- 2026-10-31 in-progress → done (task/hf-5-10) in 4m: Web realtime client maps close codes: 4001 refreshes once then reconnects (signs out if the refresh fails or the socket was refused within 60 s of opening), 4008 and 1001 reconnect on backoff and refetch on the next open, 4029 stops reconnecting, other codes back off. Web gates pass after merging plan/hf-5. Sign-in IDENTITY_IN_USE copy left in Notes (outside owned files).
