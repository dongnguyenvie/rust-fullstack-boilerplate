---
title: "BP-1.20 Mobile: photo gallery, block or report, store paywall"
id: BP-1.20
kind: phase
plan: BP-1
status: done
area: mobile
model: sonnet
brainstorm: no
priority: P0
owner: Nolan
branch: task/bp-1-20
blocked_by: [BP-1.18]
specs: []
created: 2026-11-01
updated: "2026-11-01"
order: 20
started: "2026-11-01"
finished: "2026-11-01"
minutes: 8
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

- 2026-11-01 todo → in-progress (Nolan)

- Shipped: gallery tab (add / remove / make main via `reorderPhotos`), block and report kept (contacts blocking, safety center, `SafetyLinks` out), one `PaywallScreen` at `/paywall` (entitlement + PREMIUM periods + restore + manage), invite / store / subscription / promo / consumables out.
- Outside owned files, forced by the removals: `src/core/navigation/routes.ts` (`paywall` has no params; `safety`, `safetyContacts`, `subscription` gone), `settings-screen.tsx` (Premium row opens `/paywall`, safety row out), `app/(tabs)/settings/_layout.tsx` and `app/_layout.tsx` (stack screens removed).
- Gates: typecheck, lint:unused and check:i18n still fail only outside this ticket: `features/chat` (BP-1.19: calls, `profile-card`, `expo-audio`, `useOpenMatchChat`), web `calls.*` keys (BP-1.15), unused `libphonenumber-js` (BP-1.18/1.26). check:structure, check:api:mobile, lint:names, format:check pass.
- Spec drift: safety.md says report `context` is `MEMBER | CHAT`; the generated API and `ReportContext` say `PROFILE | CHAT`. `memberPhotos` (others' gallery) has no mobile screen yet (members list is BP-1.19). `putMedia` still reads `uploadUrl`; the photos hook maps `url` to it and ignores `headers`.
- Tests needed: unit `usePhotoGrid` (upload queue order, make-main reorder); integration paywall (premium vs free render, restore); http none.
- 2026-11-01 in-progress → done (Nolan) in 8m: Gallery tab, block/report trimmed, single PREMIUM paywall; dating/store/invite/promo UI removed
