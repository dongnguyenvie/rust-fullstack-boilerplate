---
title: "HF-3.2 Mobile: business features out"
id: HF-3.2
kind: phase
plan: HF-3
status: in-progress
area: mobile
model: sonnet
brainstorm: no
priority: P0
owner: task/hf-3-2
branch: plan/hf-2
blocked_by: []
specs: []
created: 2026-10-31
updated: "2026-10-31"
order: 2
started: "2026-10-31"
---

# HF-3.2 Mobile: business features out

Plan: [HF-3](./plan)

## Goal

`apps/mobile` holds only the foundation features of `docs/new-project.md` §2 *Mobile*; one `home`
tab; native plugins of removed features gone; still on GraphQL.

## Spec

`docs/new-project.md` §2 *Mobile*, §3.8 (mobile documents), §3.9 (mobile), pitfalls 9 and 10.

## Files owned

- Modify / delete: `apps/mobile/**`.

## Steps

1. `pnpm gen mobile:feature home`, `pnpm gen mobile:screen "(tabs)/home" --feature home`; replace
   the four tabs in `app/(tabs)/_layout.tsx` with `home`; repoint `discover` defaults (pitfall 9).
2. Delete features `discover`, `matches`, `chat`, `calls`, `profile`, `profile-card`, `safety`,
   `photos`, `verification`, `subscriptions`; routes `match/`, `chat/`, `call/`, `safety/`,
   `(auth)/banned`, `paywall`, `store`, `settings/{subscription,invite}`; onboarding keeps `name`
   and `onboarding` only.
3. Delete `src/graphql/<removed module>/` and removed documents; `pnpm --filter mobile codegen`.
4. `app.json` / `app.config.ts`: drop `expo-contacts`, `expo-iap`, `expo-location`, `expo-camera`,
   `expo-audio`, `expo-video`, LiveKit, WebRTC plugins and their `PERMISSION_OPTIONS`; remove the
   dependencies by name. Report in *Notes*: the dev client must be rebuilt (ENG-535).

## Acceptance

- [ ] `pnpm check:strip apps/mobile` reports no hit outside `ALLOW`.

## Gates

- [ ] `pnpm --filter mobile typecheck`, `pnpm --filter mobile check:structure`,
      `pnpm --filter mobile lint:unused`, `pnpm check:i18n`, `pnpm lint:names`, `pnpm format:check`.
      No tests, build or dev server.

## Notes

## Log

- 2026-10-31 todo → in-progress (task/hf-3-2)
