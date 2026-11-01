---
title: "BP-1.34 Tests: mobile unit placeholders, dev client rebuild and smoke"
id: BP-1.34
kind: phase
plan: BP-1
status: done
area: test
model: sonnet
brainstorm: no
priority: P0
owner: Nolan
branch: task/bp-1-34
blocked_by: [BP-1.31]
specs: []
created: 2026-11-01
updated: "2026-11-01"
order: 34
started: "2026-11-01"
finished: "2026-11-01"
minutes: 0
---

# BP-1.34 Tests: mobile unit placeholders, dev client rebuild and smoke

Plan: [BP-1](./plan)

## Goal

Mobile unit placeholders filled; the dev client is rebuilt after the native dependency removals and the main flow is smoked on a simulator.

## Spec

ENG-441, ENG-535.

## Files owned

- Modify: `apps/mobile/**/*.test.ts(x)` placeholders.
- Not owned: product code (fix phases).

## Steps

1. Merge `origin/plan/bp-1`; `pnpm install && pnpm generate`.
2. Collect the *Tests needed* lines from the Notes of every BP-1 phase file in `apps/specs/specs/tasks/bp-001-261101-0213-foundation-strip` (grep `Tests needed`) and the skipped placeholders in code (`grep -rn 'test ticket:'`); take the ones of your area. Fill placeholder bodies in place (same file and name), following the project's test helpers (`internal/testutil`, existing `*_test.go` / `*.spec.ts`).

A failure in **implementation code** is not fixed here: `pnpm task fix BP-1.34 "<wrong behaviour>" --area <area> --test "<command>"`, commit the new fix phase file, keep going, and end `blocked` if any fix was filed. A failure in a test you own (stale expectation of a removed feature, wrong helper) you fix here.

Always: commit on `task/bp-1-34` (`test: <what>`, last line `BP-1.34`), merge `origin/plan/bp-1` (never rebase) before the final run, push `task/bp-1-34` to origin. Shared machine: test services only through `apps/api/scripts/test-stack.sh` (its own containers and ports); stop them at the end (`test-stack.sh down`); no other containers, never touch other projects' services.
3. `pnpm --filter mobile test`.
4. Simulator (macOS only): precheck free RAM ≥ 8 GB and disk ≥ 15 GB, else skip step 4 and say so. If another project's simulator is already Booted, REUSE it (install the dev client onto it, Metro on a port other than 8081); never boot a second one, never shut down or erase one you did not boot. `pnpm --filter mobile ios` (dev client rebuild), API on the test stack; smoke: sign in (email OTP sandbox) → onboarding name → Home → Members → Chat → Gallery → Paywall screen opens. Screenshot each step into the ticket Notes folder or describe it.
5. Stop Metro / API / test stack you started.

## Acceptance

- [ ] Mobile tests green; dev client builds; smoke done or skipped with reason; fix phases filed for failures.

## Gates

- [ ] `pnpm --filter mobile test`, `pnpm gates:mobile`.

## Notes

- `pnpm --filter mobile test` does not exist: apps/mobile has no test runner and no `*.test.ts(x)` or `it.todo` placeholders (owner rule: no tests, no new dependency, ENG-441). Nothing to fill; no stub added because a stub needs a runner import.
- `pnpm gates:mobile` passes (typecheck, structure, unused, api check, i18n parity 393 keys, names, format).
- Simulator smoke and dev client rebuild skipped: coordinator run notes forbid simulators on this shared machine, and free RAM is under 8 GB. Still to do on a machine with a simulator: `pnpm --filter mobile ios` (dev client rebuild, ENG-535), then sign in (email OTP sandbox) → onboarding name → Home → Members → Chat → Gallery → Paywall.
- Tests needed (collected from BP-1.18/19/20/26 Notes):
  - unit `linkToRoute` (`chats/<id>`, `home`, unknown); unit `OnboardingScreen` name validation (ACC-181) and save-then-complete; unit notification preferences toggle (`newMessage`).
  - unit `use-members` paging/query reset; unit `conversations-store` `closeConversation` by member id.
  - unit `usePhotoGrid` (upload queue order, make-main reorder); unit `scrub()` drops `birthday` (BP-1.23).
  - integration: sign-in → onboarding name → Home tab; members → Message → conversation opens; paywall premium vs free render and restore.

## Log

- 2026-11-01 todo → in-progress (Nolan)
- 2026-11-01 in-progress → done (Nolan) in 0m: No mobile runner/placeholders exist; gates:mobile green; simulator smoke skipped (shared machine); Tests needed listed
