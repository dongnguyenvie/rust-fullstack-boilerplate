---
title: "HF-3.3 Web: GraphQL to REST client"
id: HF-3.3
kind: phase
plan: HF-3
status: todo
area: web
model: sonnet
brainstorm: no
priority: P0
owner:
branch:
blocked_by: [HF-3.1, HF-2.3, HF-2.4, HF-2.5]
specs: []
created: 2026-10-31
updated: 2026-10-31
order: 3
---

# HF-3.3 Web: GraphQL to REST client

Plan: [HF-3](./plan)

## Goal

`apps/web` calls only the Go REST API through the service layer Orval generates from `openapi.yaml`; villus, graphql,
graphql-ws and every `.graphql` document are gone from the web app.

## Spec

[HF-3](./plan) *Design* (REST client), HF-2 *Design* (operations, errors, pages, auth).

## Files owned

- Modify / delete: `apps/web/**` (incl. `codegen.ts`, `package.json`).

## Steps

1. `pnpm --filter api-go openapi`; add `orval`, `@tanstack/vue-query` (latest, exact versions).
   `apps/web/orval.config.ts` exactly as [HF-3](./plan) *Design*; script `api:generate`
   (`orval --config orval.config.ts`); `app/core/api/__generated__` gitignored.
2. `app/core/api/`: client (base URL from runtime config, bearer, refresh on 401 with the session
   store, `Accept-Language`), problem+json → the existing error mapping by `code`, a Vue Query plugin.
3. Per kept feature: replace its `graphql/` documents and villus calls with the generated hooks /
   services of its tag; pages `{ data, pageInfo }` keep the same UI paging.
4. Add the `check:api` script (plan *Design*). Delete `app/core/graphql`, `app/graphql/**`, `codegen.ts`, villus / graphql / graphql-ws deps;
   update `.ls-lint.yml` and `scripts/check-web-*` only where they name `.graphql` (web lines).

## Acceptance

- [ ] `git grep -n "villus\|graphql" apps/web` returns nothing outside comments being removed.

## Gates

- [ ] `pnpm --filter web check-types`, `pnpm check:web-structure`, `pnpm check:deps`,
      `pnpm check:errors`, `pnpm check:i18n`, `pnpm lint:names`, `pnpm format:check`.
      `pnpm --filter web check:api` (new script of this phase, see the plan *Design*).
      No tests, build or dev server.

## Notes

## Log
