---
title: "BP-1.18 Mobile: dating out, home tab, onboarding and native plugins trimmed"
id: BP-1.18
kind: phase
plan: BP-1
status: done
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
minutes: 6
finished: "2026-11-01"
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

- Shipped: features `discover`, `matches`, `profile`, `profile-card`, `calls`, `verification` and routes `match/`, `call/`, onboarding steps, `settings/invite` deleted. Onboarding is one screen (`(onboarding)/onboarding` → `OnboardingScreen`, ACC-183: `updateOnboarding` then `completeOnboarding`). Tabs are Home (new `home` feature) + Chats + Gallery (placeholder `GalleryScreen` in `photos`, for BP-1.20) + Settings (`app/settings` moved to `app/(tabs)/settings`, URL `/settings` unchanged). `routes`, `links.ts` (`chats`, `home`), push targets, realtime event union (call / match events out), notification preferences (`newMessage` only), `orval.config.ts` tags, `app.json` plugins, native permission texts, `package.json` deps trimmed.
- **Native deps removed → dev client rebuild needed (ENG-535)**: `expo-location`, `expo-camera`, `expo-audio`, `expo-video`, `expo-contacts`, `@react-native-community/datetimepicker`, LiveKit (`@livekit/react-native`, `-expo-plugin`, `-webrtc`, `livekit-client`), `@config-plugins/react-native-webrtc`; also dropped the unused direct `expo-asset`. `registerGlobals()` (WebRTC) removed from `app/_layout.tsx`.
- Gates left red, all in files this ticket does not own (BP-1.19 chat, BP-1.20 photos / safety / subscriptions): typecheck errors in `features/{chat,photos,safety,subscriptions}` (removed API fields, `@/features/calls`, `@/features/profile-card`, `expo-audio`, `expo-contacts`, `routes.store`, old tiers); knip: unlisted `expo-audio` (chat voice) and `expo-contacts` (safety contacts), unresolved `@/features/calls` / `profile-card` in chat, unused exports in photos / safety / subscriptions / chat; `check:i18n`: chat `calls.*` and `profileCard.*` keys. Those phases delete or rework them. `routes.store` was removed with `ConsumableKindValue` (BP-1.20 deletes `app/store.tsx`, `app/(tabs)/chat` stays for BP-1.19). `check:api:mobile`, `check:structure`, `lint:names`, `format:check` pass.
- `check:strip apps/mobile` still reports, outside owned paths: shared theme / UI (`superlike`, `boost`, gold / match colours in `src/shared/theme/colors.ts`, `tailwind.config.js`, `Button` `superLike` variant), the ban reason `underage` in `features/auth` (API ban reasons), `core/observability/scrub.ts` `birthday`. Someone should own a shared-theme cleanup.
- `src/i18n/shell` `tabs.*` keys, `src/core/brand.ts` (`LINK_SCHEME` unused), `src/core/api/realtime.ts`, `push*.ts`, settings / auth / app-status i18n copy were edited because the removal broke them.
- Tests needed: unit: `linkToRoute` (`chats/<id>`, `home`, unknown); unit: `OnboardingScreen` name validation (ACC-181) and save-then-complete; unit: notification preferences toggle (`newMessage`); integration: sign-in → onboarding name → Home tab.

## Log

- 2026-11-01 todo → in-progress (Nolan)
- 2026-11-01 in-progress → blocked (Nolan): Mobile core done; gates red only in chat/photos/safety/subscriptions (BP-1.19/1.20)
- 2026-11-01 blocked → done (Nolan): coordinator: remaining red gates are in BP-1.19/BP-1.20 paths; shared theme leftovers split to BP-1.26
