---
title: "BP-1.26 Mobile: shared theme and UI dating leftovers"
id: BP-1.26
kind: phase
plan: BP-1
status: done
area: mobile
model: haiku
brainstorm: no
priority: P0
owner: Nolan
branch: task/bp-1-26
blocked_by: [BP-1.18]
specs: []
created: 2026-11-01
updated: "2026-11-01"
order: 26
started: "2026-11-01"
finished: "2026-11-01"
minutes: 1
---

# BP-1.26 Mobile: shared theme and UI dating leftovers

Plan: [BP-1](./plan)

## Goal

`pnpm check:strip apps/mobile` has no hits in shared theme / UI / core files (BP-1.18 Notes): no super like, boost, gold or match colours, no `superLike` button variant, no `birthday` in the scrubber.

## Spec

ENG-561; `docs/new-project.md` §3.9.

## Files owned

- Modify: `apps/mobile/src/shared/theme/colors.ts`, `apps/mobile/tailwind.config.js`, `apps/mobile/src/shared/ui/**` (e.g. `Button` variants), `apps/mobile/src/core/observability/scrub.ts`, `scripts/strip-terms.mjs` (ALLOW only).
- Not owned: `features/**` and `app/**` (BP-1.19, BP-1.20).

## Steps

1. Merge `origin/plan/bp-1`. `pnpm check:strip apps/mobile` and list hits in owned files.
2. Remove dating tokens and variants; replace any usage in shared UI with a neutral variant (`primary`). If a feature file still uses a removed token, leave it and list it in Notes for BP-1.19/1.20 (do not edit features).
3. The ban reason `underage` in `features/auth` comes from the API (SAF/MOD rules kept): ALLOW it in `scripts/strip-terms.mjs` with that reason.

Always: commit on `task/bp-1-26` as you go (`mobile: <what>`, last line `BP-1.26`), merge `origin/plan/bp-1` (never rebase) before the final gate, push the branch `task/bp-1-26` to origin (never `plan/bp-1` / `master`). No tests.

## Acceptance

- [ ] No strip hits in owned files.

## Gates

- [ ] `pnpm --filter mobile typecheck` (errors only in BP-1.19/1.20 paths are expected), `pnpm lint:names`, `pnpm format:check`, `pnpm check:strip apps/mobile` for owned paths.

## Notes

- Done in owned files: `colors.ts` (no `superlike`, `boost`, `gold`; `GRADIENTS.gold` and `GRADIENTS.match` removed), `tailwind.config.js` (same tokens out), `shared/ui/button.tsx` (`superLike` variant and text variant out; `like` / `pass` kept, comment no longer says "Tinder-style"), `core/observability/scrub.ts` (`birthday` out of the scrubber), `scripts/strip-terms.mjs` (ALLOW `underage` in `apps/mobile/src/features/auth/**`, the API ban reason).
- `pnpm check:strip apps/mobile --all` has no hits in the owned files.
- Left for BP-1.19 / 1.20 (features, not edited); they stop compiling once the tokens are gone:
  - `features/subscriptions/screens/paywall-screen.tsx`: `GRADIENTS.gold`, `COLORS.gold`, `bg-gold`, plan names and perks (`boost`, `superLikes`).
  - `features/subscriptions/screens/store-screen.tsx`: `COLORS.superlike`, `COLORS.boost`, `bg-gold/20`, super likes and boosts store tabs.
  - `features/subscriptions/i18n/en.ts`, `vi.ts`: super likes, boosts, likes-you, gold plan copy (strip terms).
  - `features/chat`, `features/safety`, `features/photos`: strip terms in code and i18n (calls, voice, GIF, icebreakers, contact blocks, `matchId`); the typecheck error count (138) sits there.
- Gates run on `task/bp-1-26`: `check:structure`, `check:api:mobile`, `lint:names`, `format:check` pass. `typecheck` fails only in `features/*` (above). `lint:unused` fails on `features/*` imports and exports (`@/features/calls`, `expo-audio`, `expo-contacts`, photo and safety exports). `check:i18n` fails on `apps/web` calls keys (BP-1.15 / 1.16 area, not mobile).
- Tests needed: none (owner rule). Client scrub and theme tokens have no test yet; unit for `scrub()` would cover `birthday` removal (BP-1.23).

## Log

- 2026-11-01 todo → in-progress (Nolan)
- 2026-11-01 in-progress → done (Nolan) in 1m: Shared theme, button variants and scrubber cleared of dating tokens; underage ALLOWed for features/auth; features left for BP-1.19/1.20 listed in Notes
