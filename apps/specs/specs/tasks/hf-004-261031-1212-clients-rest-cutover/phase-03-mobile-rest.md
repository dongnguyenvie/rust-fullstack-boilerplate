---
title: "HF-4.3 Mobile: GraphQL to REST (Orval), realtime client"
id: HF-4.3
kind: phase
plan: HF-4
status: in-progress
area: mobile
model: sonnet
brainstorm: no
priority: P0
owner: task/hf-4-3
branch: plan/hf-2
blocked_by: [HF-2.3, HF-2.4, HF-2.5, HF-3.1, HF-3.2, HF-3.3, HF-3.4, HF-3.5]
specs: []
created: 2026-10-31
updated: "2026-10-31"
order: 3
started: "2026-10-31"
---

# HF-4.3 Mobile: GraphQL to REST (Orval), realtime client

Plan: [HF-4](./plan)

## Goal

`apps/mobile` calls only the Go API through the Orval-generated service layer and the realtime
client; urql, graphql, graphql-ws and every `.graphql` document are gone.

## Spec

[HF-4](./plan) *Design*; HF-2 *Design*.

## Files owned

- Create: `apps/mobile/orval.config.ts`, `apps/mobile/src/core/api/**`, `apps/mobile/scripts/check-api.mjs`.
- Modify / delete: `apps/mobile/**` (incl. `src/core/graphql`, `src/graphql/**`, codegen config,
  `scripts/check-graphql.mjs`, `package.json`).

## Steps

1. `pnpm --filter api openapi`; add `orval`, `@tanstack/react-query` (latest, exact).
   `orval.config.ts` (member tags), `api:generate`, gitignore.
2. `src/core/api/client.ts` (mutator: `src/core/config.ts` base URL, bearer from `src/core/session`,
   refresh on 401, locale), `realtime.ts`, QueryClient provider in the root layout;
   `src/core/upload.ts` on the presign operations.
3. Every feature: generated hooks; subscriptions become realtime hooks (chat, typing, match, calls).
4. `check:api` script; delete urql / `@urql/exchange-auth` / graphql / graphql-ws (JS only).

## Acceptance

- [ ] `git grep -n -i "urql\|graphql" apps/mobile` returns nothing.

## Gates

- [ ] `pnpm --filter mobile typecheck`, `pnpm --filter mobile check:structure`,
      `pnpm --filter mobile lint:unused`, `pnpm check:i18n`, `pnpm lint:names`, `pnpm format:check`,
      `pnpm --filter mobile check:api`. No tests, build or dev server.

## Notes

- From HF-2.2 (coordinator): mobile `check:structure` must learn the generated hooks for ENG-370 / ENG-371.

## Log

- 2026-10-31 todo → in-progress (task/hf-4-3)
