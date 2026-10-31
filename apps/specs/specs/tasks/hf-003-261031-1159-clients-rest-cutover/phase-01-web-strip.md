---
title: "HF-3.1 Web: business features out"
id: HF-3.1
kind: phase
plan: HF-3
status: in-progress
area: web
model: sonnet
brainstorm: no
priority: P0
owner: task/hf-3-1
branch: plan/hf-2
blocked_by: []
specs: []
created: 2026-10-31
updated: "2026-10-31"
order: 1
started: "2026-10-31"
---

# HF-3.1 Web: business features out

Plan: [HF-3](./plan)

## Goal

`apps/web` holds only the foundation features of `docs/new-project.md` §2 *Web*; sign-in lands on
a new `app/home` page; still on GraphQL.

## Spec

`docs/new-project.md` §2 *Web*, §3.8 (web documents), §3.9 (web), pitfalls 9 and 10.

## Files owned

- Modify / delete: `apps/web/**`, `apps/web/i18n/locales/{en,vi}.json`.

## Steps

1. `pnpm gen:page app/home --layout app --title "Home"`; repoint every `discover` default
   (pitfall 9 list) to `ROUTES.app.home`.
2. Delete features `discover`, `matches`, `profile`, `profile-card`, `safety`, `photos`, `chat`,
   `calls`, `subscriptions`, `admin-promo-codes`, `admin-queues`, `admin-ban-list`; pages
   `app/{discover,explore,likes,top-picks,matches,chats,profile,safety}`, `appeal`,
   `invite/[code]`, `app/invite`, `app/settings/subscription`, `community-guidelines`.
3. Adapt `shell/` nav, `ROUTES`, `ADMIN_NAV`, `nuxt.config.ts` `i18n.pages`, `settings`,
   `onboarding` (name step only), `admin-users`, `admin-metrics`, `admin/index`.
4. Delete `app/graphql/<removed module>/` and removed documents; `pnpm --filter web codegen`.
5. i18n: drop namespaces `discover`, `profileCard`, `profile`, `matches`, `subscriptions`, `chat`,
   `calls`, `safety`, `photos` in EN and VI.
6. Remove now-unused dependencies by name (`livekit-client`, `@livekit/track-processors`, …).

## Acceptance

- [ ] `pnpm check:strip apps/web` reports no hit outside `ALLOW`.

## Gates

- [ ] `pnpm --filter web check-types`, `pnpm check:web-structure`, `pnpm check:deps`,
      `pnpm check:errors`, `pnpm check:i18n`, `pnpm lint:names`, `pnpm format:check`.
      No tests, build or dev server.

## Notes

## Log

- 2026-10-31 todo → in-progress (task/hf-3-1)
