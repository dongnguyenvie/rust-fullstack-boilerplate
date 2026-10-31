---
title: "HF-3.4 Mobile: GraphQL to REST client"
id: HF-3.4
kind: phase
plan: HF-3
status: todo
area: mobile
model: sonnet
brainstorm: no
priority: P0
owner:
branch:
blocked_by: [HF-3.2, HF-2.3, HF-2.4, HF-2.5]
specs: []
created: 2026-10-31
updated: 2026-10-31
order: 4
---

# HF-3.4 Mobile: GraphQL to REST client

Plan: [HF-3](./plan)

## Goal

`apps/mobile` calls only the Go REST API through the service layer Orval generates from `openapi.yaml`; urql, graphql,
graphql-ws and every `.graphql` document are gone from the mobile app.

## Spec

[HF-3](./plan) *Design* (REST client), HF-2 *Design* (operations, errors, pages, auth).

## Files owned

- Modify / delete: `apps/mobile/**` (incl. its codegen config, `scripts/check-graphql.mjs`,
  `package.json`).

## Steps

1. `pnpm --filter api-go openapi`; add `orval`, `@tanstack/react-query` (latest, exact versions).
   `apps/mobile/orval.config.ts` exactly as [HF-3](./plan) *Design*; script `api:generate`
   (`orval --config orval.config.ts`); `src/core/api/__generated__` gitignored.
2. `src/core/api/`: client (`src/core/config.ts` base URL, bearer from `src/core/session`, refresh
   on 401, locale header), problem+json → the existing error mapping by `code`, QueryClient provider
   in the root layout; `src/core/upload.ts` uses the presign operations.
3. Per kept feature: replace its `graphql/` documents and urql calls with the generated hooks /
   services of its tag; pages `{ data, pageInfo }` keep the same UI paging.
4. Add the `check:api` script (plan *Design*). Delete `src/core/graphql`, `src/graphql/**`, the codegen config, `scripts/check-graphql.mjs`,
   urql / `@urql/exchange-auth` / graphql / graphql-ws deps (JS only, no native rebuild).

## Acceptance

- [ ] `git grep -n "urql\|graphql" apps/mobile` returns nothing.

## Gates

- [ ] `pnpm --filter mobile typecheck`, `pnpm --filter mobile check:structure`,
      `pnpm --filter mobile lint:unused`, `pnpm check:i18n`, `pnpm lint:names`, `pnpm format:check`.
      `pnpm --filter mobile check:api` (new script of this phase, see the plan *Design*).
      No tests, build or dev server.

## Notes

## Log
