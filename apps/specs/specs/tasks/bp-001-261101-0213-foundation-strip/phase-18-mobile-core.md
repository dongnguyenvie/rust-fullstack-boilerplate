---
title: "BP-1.18 Mobile: dating out, home tab, onboarding and native plugins trimmed"
id: BP-1.18
kind: phase
plan: BP-1
status: in-progress
area: mobile
model: sonnet
brainstorm: no
priority: P0
owner: Nolan
branch: task/bp-1-18
blocked_by: [BP-1.13]
specs: []
created: 2026-11-01
updated: "2026-11-01"
order: 18
started: "2026-11-01"
started_at: "2026-10-31T20:25:27.178Z"
---

# BP-1.18 Mobile: dating out, home tab, onboarding and native plugins trimmed

Plan: [BP-1](./plan)

## Goal

Mobile has no dating feature: one Home tab, onboarding = name, native plugins of removed features dropped.

## Spec

BP-1.3 rules; `docs/new-project.md` §3.8, §3.9.

## Files owned

- Delete: features `discover`, `matches`, `profile`, `profile-card`, `calls`, `verification`; routes `match/`, `call/`, `(onboarding)/{birthday,gender,interested-in,location,photos,underage}`, `settings/invite`.
- Modify: `(tabs)/` (Home + Chats + Gallery + Settings tabs; Chats/Gallery screens are placeholders owned by BP-1.19/1.20), `orval.config.ts`, `src/core/navigation/links.ts`, `features/auth` start screen + `use-auth-route.ts`, `app.config.ts` plugins (`expo-location`, `expo-camera`, `expo-audio`, `expo-video`, LiveKit, WebRTC out; keep `expo-contacts`? no — out; keep `expo-iap`), `package.json` deps of removed plugins.
- Not owned: `features/{chat,photos,safety,subscriptions}` and their routes (BP-1.19/1.20).

## Steps

1. Merge `origin/plan/bp-1`; `pnpm install && pnpm generate`.
2. `pnpm gen mobile:feature home`, `pnpm gen mobile:screen "(tabs)/home" --feature home`.
3. Note in Notes: native deps removed → dev client rebuild needed (ENG-535).

Always: commit on `task/bp-1-18` as you go (`<area>: <what>`, last line `BP-1.18`), merge `origin/plan/bp-1` (never rebase) before the final gate, push the branch `task/bp-1-18` to origin (never `plan/bp-1` / `master`). Placeholders only, no real tests (owner rule): a test you would write becomes a named skipped stub next to the code (Go `t.Skip("test ticket: <scenario>")`, TS `it.todo("<scenario>")`) and a line under *Tests needed* in Notes.

## Acceptance

- [ ] Removed features gone; the demo screens render with the generated API hooks; no dead imports.

## Gates

- [ ] `pnpm gates:mobile`, `pnpm check:strip apps/mobile` (for owned paths).

## Notes

## Log

- 2026-11-01 todo → in-progress (Nolan)
