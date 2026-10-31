---
title: "BP-1.20 Mobile: photo gallery, block or report, store paywall"
id: BP-1.20
kind: phase
plan: BP-1
status: todo
area: mobile
model: sonnet
brainstorm: no
priority: P0
owner:
branch:
blocked_by: [BP-1.18]
specs: []
created: 2026-11-01
updated: "2026-11-01"
order: 20
---

# BP-1.20 Mobile: photo gallery, block or report, store paywall

Plan: [BP-1](./plan)

## Goal

Mobile photo gallery, block/report on members, and a store paywall sample.

## Spec

BP-1.3 rules; `docs/new-project.md` §3.8, §3.9.

## Files owned

- Modify: `features/photos` → `(tabs)/gallery`, `features/safety` (block/report from members), routes `safety/`; `features/subscriptions` + `paywall.tsx` / `store.tsx` → one paywall screen buying the `PREMIUM` product via `expo-iap` and showing entitlement; `(auth)/banned` stays (moderation slim).

## Steps

1. Merge `origin/plan/bp-1`; `pnpm install && pnpm generate`.
2. Remove tier/promo/invite UI.

Always: commit on `task/bp-1-20` as you go (`<area>: <what>`, last line `BP-1.20`), merge `origin/plan/bp-1` (never rebase) before the final gate, push the branch `task/bp-1-20` to origin (never `plan/bp-1` / `master`). Placeholders only, no real tests (owner rule): a test you would write becomes a named skipped stub next to the code (Go `t.Skip("test ticket: <scenario>")`, TS `it.todo("<scenario>")`) and a line under *Tests needed* in Notes.

## Acceptance

- [ ] Removed features gone; the demo screens render with the generated API hooks; no dead imports.

## Gates

- [ ] `pnpm gates:mobile`, `pnpm check:strip apps/mobile` (for owned paths).

## Notes

- From BP-1.9: photos API changed shape: responses wrap {data}, ids instead of objects, flat upload (presign+confirm, HEIC normalised on confirm). See BP-1.9 Notes. (from BP-1.9)

## Log
