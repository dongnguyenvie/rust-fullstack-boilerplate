---
title: "HF-4.1 Web member app: GraphQL to REST (Orval), realtime client"
id: HF-4.1
kind: phase
plan: HF-4
status: done
area: web
model: sonnet
brainstorm: no
priority: P0
owner: task/hf-4-1
branch: plan/hf-2
blocked_by: [HF-2.3, HF-2.4, HF-2.5, HF-3.1, HF-3.2, HF-3.3, HF-3.4, HF-3.5]
specs: []
created: 2026-10-31
updated: "2026-10-31"
order: 1
started: "2026-10-31"
finished: "2026-10-31"
---

# HF-4.1 Web member app: GraphQL to REST (Orval), realtime client

Plan: [HF-4](./plan)

## Goal

The member side of `apps/web` (every feature except `admin-*`) calls only the Go API through the
Orval-generated service layer and the realtime client; the shared `core/api` exists for HF-4.2.

## Spec

[HF-4](./plan) *Design*; HF-2 *Design* (operations, errors, pages, auth, realtime envelope).

## Files owned

- Create: `apps/web/orval.config.ts`, `apps/web/app/core/api/**`, `scripts/check-web-api.mjs`.
- Modify / delete: `apps/web/app/**` except `app/features/admin*/**` and `app/pages/admin/**`;
  `apps/web/package.json`, `apps/web/nuxt.config.ts`.

## Steps

1. `pnpm --filter api openapi`; add `orval`, `@tanstack/vue-query` (latest, exact). `orval.config.ts`
   with two outputs (member tags → `__generated__/member`, `admin-*` → `__generated__/admin` for
   HF-4.2); script `api:generate`; gitignore.
2. `app/core/api/client.ts` (mutator), `realtime.ts`, Vue Query plugin.
3. Per member feature (auth, onboarding, discover, matches, chat, calls, profile, photos, safety,
   settings, subscriptions, support, legal, marketing): replace `graphql/` documents and villus
   calls with generated hooks; subscriptions become realtime hooks.
4. `check:api` (`scripts/check-web-api.mjs`, root script `check:api:web`). Leave `admin*` features
   untouched (HF-4.2); delete villus / graphql only when nothing outside `admin*` imports them.

## Acceptance

- [ ] No member feature imports villus, graphql or a `.graphql` document.

## Gates

- [ ] `pnpm --filter web check-types`, `pnpm check:web-structure`, `pnpm check:deps`,
      `pnpm check:errors`, `pnpm check:i18n`, `pnpm lint:names`, `pnpm format:check`,
      `pnpm check:api:web`. No tests, build or dev server.

## Notes

- From HF-3.7 (coordinator): `TEMPORARILY_UNAVAILABLE` on the deck no longer exists (allowances are
  counted from rows, DIS-37/38); drop that path in `features/discover/composables/use-deck.ts`
  (comment at :216) and reword WEB-44a in `web.md` in the same commit.

## Log

- 2026-10-31 todo → in-progress (task/hf-4-1)
- 2026-10-31 in-progress → done (task/hf-4-1): Web member app on Orval (vue-query) services + WebSocket realtime client; core/api (client, errors, realtime), api plugin, REST session routes, check:api:web guard. Admin keeps GraphQL until HF-4.2.
