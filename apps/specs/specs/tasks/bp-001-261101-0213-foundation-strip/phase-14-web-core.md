---
title: "BP-1.14 Web: dating out, home page, shell, generated tags"
id: BP-1.14
kind: phase
plan: BP-1
status: done
area: web
model: sonnet
brainstorm: no
priority: P0
owner: Nolan
branch: task/bp-1-14
blocked_by: [BP-1.13]
specs: []
created: 2026-11-01
updated: "2026-11-01"
order: 14
started: "2026-11-01"
finished: "2026-11-01"
minutes: 5
---

# BP-1.14 Web: dating out, home page, shell, generated tags

Plan: [BP-1](./plan)

## Goal

Web has no dating feature; sign-in lands on a new home page; shell, routes and Orval tags match the stripped API.

## Spec

BP-1.3 rules; `docs/new-project.md` §3.8, §3.9.

## Files owned

- Delete: features `discover`, `matches`, `profile`, `profile-card`, `calls`, `admin-promo-codes`, `subscriptions`; pages `app/{discover,explore,likes,top-picks,matches,profile}`, `invite/[code]`, `app/invite`, `app/settings/subscription`.
- Modify: `orval.config.ts` tags, `core/api/realtime.ts` handlers, `shell/*`, `ROUTES`, `nuxt.config.ts` i18n pages, `features/auth/auth-redirect.ts`, `pages/app/index.vue`, onboarding (name only), `i18n/locales/{en,vi}.json` (remove namespaces).
- Not owned: `features/{chat,photos,safety}` and `pages/app/{chats,safety}` (BP-1.15/1.16), `features/admin*` (BP-1.17) except fixing their imports of removed tags minimally.

## Steps

1. Merge `origin/plan/bp-1`; `pnpm install && pnpm generate`.
2. `pnpm gen:page app/home --layout app --title "Home"` (simple welcome + links to Members, Chats, Gallery); repoint every discover default (pitfall 9).
3. Delete, trim nav and i18n, regenerate Orval.

Always: commit on `task/bp-1-14` as you go (`<area>: <what>`, last line `BP-1.14`), merge `origin/plan/bp-1` (never rebase) before the final gate, push the branch `task/bp-1-14` to origin (never `plan/bp-1` / `master`). Placeholders only, no real tests (owner rule): a test you would write becomes a named skipped stub next to the code (Go `t.Skip("test ticket: <scenario>")`, TS `it.todo("<scenario>")`) and a line under *Tests needed* in Notes.

## Acceptance

- [ ] Removed features gone; the demo screens render with the generated API hooks; no dead imports.

## Gates

- [ ] `pnpm gates:web`, `pnpm check:strip apps/web` (for owned paths).

## Notes

- web.md swipe/matches/likes sections (~64 hits) are yours to withdraw/rewrite with the web strip (spec file apps/specs/specs/boilerplate/web.md, web-shell.md 6). (from BP-1.2)
- From BP-1.3: web.md WEB-67/70/71 still use match wording: rewrite or withdraw with the web strip. (from BP-1.3)

- BP-1.14 done: dating features, pages, `/app/home` (links Chats, Safety, Settings), shell nav (Home, Chat, Settings), `ROUTES`, Orval tags, realtime events, name-only onboarding, i18n namespaces, `web.md` rules withdrawn or rewritten (WEB-1..8, 16..16b, 37..39, 41..43a, 45, 49..55 stubs). Removed `livekit-client` and `@livekit/track-processors` from `apps/web/package.json` (check:deps).
- Gates left red for other tickets (remaining `check-types` / `check:i18n` / `check:strip` errors are all in their paths): chat (calls, voice, GIF, matchId, `firstName`, `calls.*` and `newMatchPreview` keys, `useItsAMatch` import, `ROUTES.app.matches` link in inbox) = BP-1.15; photos `moderationStatus`/`photos` fields, safety `reportableContacts` / `PAST_CONTACT` and `ROUTES.app.safety` page content = BP-1.16; admin metrics SWIPES/MATCHES, photo and verification queues (pages, `PHOTO_REVIEW`, `ModerationDecision`), promo-code i18n/audit labels, user detail profile tab (`onboarding.genders` removed), `ClearableField`, appeals `underage` = BP-1.17.
- Not owned, left: the dating landing (`views/index`, `marketing.*` i18n), `assets/css/main.css` swipe tokens, `views/design-system` samples, `web-shell.md` swipe tokens; home page links Members and Gallery once BP-1.15 / 1.16 add those routes.
- Tests needed: unit: `nextMemberRoute` lands on `/app/home` (features/auth/auth-redirect.ts); unit: `useOnboarding` saves the name then completes; http/e2e: sign-in -> onboarding name -> `/app/home` shows three links.

## Log

- 2026-11-01 todo → in-progress (Nolan)
- 2026-11-01 in-progress → done (Nolan) in 5m: Web dating out; Home page, shell, ROUTES, Orval tags, name-only onboarding, web.md rewritten; remaining red gates are chat/photos/safety/admin paths of BP-1.15-17
