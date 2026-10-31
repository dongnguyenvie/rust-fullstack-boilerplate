---
title: "BP-1.31 Mobile: like and pass colour tokens to neutral names"
id: BP-1.31
kind: phase
plan: BP-1
status: todo
area: mobile
model: haiku
brainstorm: no
priority: P0
owner:
branch:
blocked_by: [BP-1.30]
specs: []
created: 2026-11-01
updated: 2026-11-01
order: 31
---

# BP-1.31 Mobile: like and pass colour tokens to neutral names

Plan: [BP-1](./plan)

## Goal

No swipe-era colour names remain in mobile: `like` / `pass` tokens and Button variants become neutral (`success` / `danger`, or the existing equivalents).

## Spec

ENG-561.

## Files owned

- Modify: `apps/mobile/src/shared/theme/colors.ts`, `apps/mobile/tailwind.config.js`, `apps/mobile/src/shared/ui/button.tsx`, and every usage (`grep -rn "text-like\|text-pass\|bg-like\|bg-pass\|variant=\"like\"\|variant=\"pass\"" apps/mobile/src apps/mobile/app`), e.g. `shared/components/load-error.tsx`.

## Steps

1. Merge `origin/plan/bp-1`. If `success` / `danger` tokens exist, map onto them; else rename `like`→`success`, `pass`→`danger` with the same colours.
2. Update every usage; `pnpm check:strip apps/mobile`.

Always: commit on `task/bp-1-31` (`mobile: <what>`, last line `BP-1.31`), merge `origin/plan/bp-1` before the final gate, push `task/bp-1-31`. No tests.

## Acceptance

- [ ] No `like` / `pass` token or variant left.

## Gates

- [ ] `pnpm gates:mobile`.

## Notes

## Log
