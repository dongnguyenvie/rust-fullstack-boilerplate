---
title: "BP-1.31 Mobile: like and pass colour tokens to neutral names"
id: BP-1.31
kind: phase
plan: BP-1
status: done
area: mobile
model: haiku
brainstorm: no
priority: P0
owner: Nolan
branch: task/bp-1-31
blocked_by: [BP-1.30]
specs: []
created: 2026-11-01
updated: "2026-11-01"
order: 31
started: "2026-11-01"
finished: "2026-11-01"
minutes: 1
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

- No `success` / `danger` tokens existed, so step 1 renamed: `like` → `success`, `pass` → `danger`, same hex (`#10B981`, `#F43F5E`) in `shared/theme/colors.ts`, `tailwind.config.js` and the `Button` variants. `Button`'s existing `destructive` variant is kept (now `bg-danger`).
- 25 usage files under `apps/mobile/src` renamed (`text-` / `bg-` classes and `COLORS.` refs); avatar's online dot is `bg-success`.
- Not owned, left as is: `apps/mobile/global.css` line 22 comment still reads `/* pass #F43F5E */` (cosmetic, one line); mobile docs that mention the old names, if any, are for BP-1.26 / BP-1.28.
- `pnpm check:strip apps/mobile` reports about 770 leftovers, none from like/pass (no strip term covers them); they are the dating-era hits owned by BP-1.26 and BP-1.28.
- Go on this machine is 1.25.5, not 1.27; not needed for mobile gates, `pnpm generate` ran fine.
- Tests needed: none in this phase (owner rule). BP-1.34 covers the mobile unit placeholders and the dev client smoke.

## Log

- 2026-11-01 todo → in-progress (Nolan)
- 2026-11-01 in-progress → done (Nolan) in 1m: Renamed like to success and pass to danger (same hex) in colors.ts, tailwind, Button variants and 25 usage files; gates:mobile green.
