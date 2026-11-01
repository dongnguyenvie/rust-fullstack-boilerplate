---
title: "BP-1.36 Tests: mobile dev client rebuild + simulator smoke"
id: BP-1.36
kind: phase
plan: BP-1
status: done
area: mobile
model: sonnet
brainstorm: no
priority: P0
owner: Nolan
branch: task/bp-1-36b
blocked_by: [BP-1.37, BP-1.38, BP-1.39]
specs: []
created: 2026-11-01
updated: "2026-11-01"
order: 36
started: "2026-11-01"
rerun: yes
minutes: 11
finished: "2026-11-01"
---

# BP-1.36 Tests: mobile dev client rebuild + simulator smoke

Plan: [BP-1](./plan)

## Goal

The mobile dev client is rebuilt on the stripped `plan/bp-1` and a simulator smoke of the kept flows passes (left over from BP-1.34, which skipped it for low RAM).

## Files owned

- Modify: this phase file (Notes: results, bugs). No app code; a bug becomes a fix phase via `pnpm task fix BP-1.36 ...`.
- Not owned: everything else.

## Steps

1. Precheck with `memory_pressure | tail -1` (macOS reclaims inactive/compressed pages, so `vm_stat` free pages understate it): system-wide free >= 50% (about 8 GB of 16) and `df -g /` >= 15 GB. Coordinator measured 60% free, 59 GB disk on 2026-11-01. If short, report BLOCKED with the numbers; never kill other projects' processes or containers.
2. Simulators ARE allowed on this machine (04 lap-m2, Xcode installed). If a simulator is already Booted, reuse it (install onto it), never boot a second one, never shut down or erase it. Metro on a port other than 8081 if 8081 is taken.
3. Start the API test stack (`apps/api/scripts/test-stack.sh`) for the backend; stop it when done.
4. `pnpm --filter mobile ios` (dev client rebuild, ENG-535) pointed at that API.
5. Smoke: sign in (email OTP sandbox / Mailpit) -> onboarding name -> Home -> Members -> open a chat and send a message -> Gallery upload -> Paywall renders (free vs premium) -> report/block a member. Screenshot each step into the scratch folder, not the repo.
6. Clean up: stop Metro, test stack and the app; leave the simulator as you found it.

## Acceptance

- [ ] Dev client builds and launches on the simulator.
- [ ] Each smoke step passes, or has a fix phase filed with expected/actual.

## Gates

- [ ] `pnpm gates:mobile` green on the merged state.

## Notes

Run 2026-11-01 on iPhone 17 Pro (iOS 26.1), booted by this run and shut down after; API test stack on port 7101, Metro on 8099, both stopped. Precheck: memory_pressure 61% free, 59 GB disk. Screenshots: the session scratchpad, not the repo.

- Dev client: `expo run:ios` (ENG-535) builds (0 errors, 5 warnings, the Sentry debug-symbols script runs every build) and launches on the stripped plan.
- Passed: sign-in screen, email OTP (code read from Mailpit), first-name onboarding, Home ("Hi, Smoke"), four tabs (Home, Chats, Gallery, Settings), Chats empty state, Gallery grid (9 empty slots), Settings, Premium paywall renders as Free with Subscribe disabled and "Prices aren't available right now" (no store products on a simulator; the premium state was not exercised).
- Bug 1 (fix phase needed): Members screen, opened from Chats (add-member icon). With a second active member in the API (seeded through the auth endpoints) the row ("Other" and a Message button) renders blurred behind the header and cannot be tapped, so open chat, send a message and report/block a member were not reached. Expected: list below the header, row tappable. Same screen: the search field sits under the status bar and dynamic island (time overlaps "Search by name").
- Bug 2 (minor): on the sign-in screen an empty warning toast (yellow "!" icon, no text) is shown at the bottom and covers the Send code button on the email step until dismissed.
- Not run: Gallery photo upload (no photo picked), chat send, report, block, Premium with a store product.
- Dev note: `idb ui text` drops characters when typing long strings; type short pieces.
- Untracked build output left in the worktree: `apps/mobile/.expo/`, `apps/mobile/.gitignore` (not committed).
- Gates: `pnpm gates:mobile` green after merging plan/bp-1.

Tests needed: none beyond the smoke; an e2e smoke of sign-in -> onboarding -> Members -> chat (e2e, apps/mobile) once Bug 1 is fixed.
- Rerun after BP-1.37/1.38: (1) verify Members below header + tappable, then chat send, report, block, gallery upload (pick a photo: xcrun simctl addmedia booted <png> first). (2) The empty yellow toast on sign-in is a React Native LogBox warning: tap it, copy the full warning text and stack into Notes; if the cause is an obvious one-line fix in apps/mobile (e.g. missing key prop, deprecated prop), fix it in this ticket and say so, else file a fix phase with the text.

Rerun 2 (2026-11-01, after BP-1.37 / BP-1.38; iPhone 17 Pro iOS 26.1 booted by this run and shut down after; API test stack on 7101, Metro on 8099, all stopped; screenshots in the session scratchpad). Precheck: memory_pressure 64% free, 51 GB disk.

- Dev client: `expo run:ios` builds and launches on the stripped plan.
- Passed: email OTP sign-in (code from Mailpit), first-name onboarding, Home, Chats, Members (BP-1.37 verified: search field and row sit below the header, the row is tappable), open chat and send a message ("Hello" shown), More options -> Report (spam) -> confirmation "Peer is blocked, so you won't see each other again", Gallery upload (photo confirmed, shown as Main), Premium paywall renders as Free (Subscribe disabled, "Prices aren't available right now", no store products on a simulator).
- Not run: Premium with a store product; a separate Block action (the report flow blocks the member, as its confirmation says).
- Observation: after report + block, going Back to Members still listed the blocked member (stale list until reload); not confirmed as a bug, check on the next pass.
- Gallery note: a 256 px PNG fails with "This photo is too small or not supported" (expected: the API minimum); a 1200 px image uploads.
- Fixed in this ticket (one line, apps/mobile/app/_layout.tsx): removed `<Stack.Screen name="store">`, a leftover of the stripped store module; Expo Router logged `No route named "store"` five times per launch.
- Empty toast on sign-in (BP-1.38) still shows: a white card at the bottom with a yellow "!" and an X, no text. It is not the app's `ToastProvider` (that one is dark and at the top), so BP-1.38's blank-text guard does not reach it. Tapping it only dismisses it (no LogBox detail page opens), so the text could not be read. Metro logged at that launch: `ImageBackground is deprecated` (already in `ignore-logs.ts`) and two `Require cycle` warnings (`core/session/index.ts -> use-session.ts -> __generated__/auth/auth.ts -> core/api/client.ts -> core/session/index.ts`, and the same through `core/api/refresh.ts`). Fix phase filed for it.
- Dev note: `idb ui describe-all` frames list y first; tap at x = frame x + width/2.

## Log

- 2026-11-01 todo → in-progress (Nolan)
- 2026-11-01 in-progress → blocked (Nolan): Build + launch + sign-in/onboarding/Home/tabs/paywall pass; Members list row is under the header and untappable (fix phase needed), so chat send, gallery upload, report/block not reached
- 2026-11-01 waiting for BP-1.37 too
- 2026-11-01 waiting for BP-1.38 too
- 2026-11-01 blocked → todo (Nolan): rerun after fixes
- 2026-11-01 todo → in-progress (Nolan)
- 2026-11-01 in-progress → blocked (Nolan): waiting for BP-1.39
- 2026-11-01 blocked → done (Nolan): verified by BP-1.40 on simulator
