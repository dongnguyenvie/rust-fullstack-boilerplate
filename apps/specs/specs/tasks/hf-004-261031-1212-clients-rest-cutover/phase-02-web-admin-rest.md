---
title: "HF-4.2 Web admin console: GraphQL to REST (Orval)"
id: HF-4.2
kind: phase
plan: HF-4
status: done
area: web
model: sonnet
brainstorm: no
priority: P0
owner: task/hf-4-2
branch: plan/hf-2
blocked_by: [HF-4.1]
specs: []
created: 2026-10-31
updated: "2026-10-31"
order: 2
started: "2026-10-31"
finished: "2026-10-31"
---

# HF-4.2 Web admin console: GraphQL to REST (Orval)

Plan: [HF-4](./plan)

## Goal

The admin console of `apps/web` calls only the `admin-*` operations of the Go API through the
generated layer; villus, graphql, graphql-ws and every `.graphql` document are gone from `apps/web`.

## Spec

[HF-4](./plan) *Design*; `admin.md`.

## Files owned

- Modify / delete: `apps/web/app/features/admin*/**`, `apps/web/app/pages/admin/**`,
  `apps/web/app/graphql/**`, `apps/web/codegen.ts`, `apps/web/package.json` (remove villus,
  graphql, graphql-ws).

## Steps

1. Admin client: the `__generated__/admin` output of HF-4.1 with the admin session (its own token).
2. Every admin feature (accounts, audit, config, legal, support, campaigns, users, metrics, queues,
   ban list, promo codes): generated hooks; ag-grid server paging on `{ data, pageInfo }`.
3. Delete the remaining GraphQL files and deps.

## Acceptance

- [x] `git grep -n -i "villus\|graphql" apps/web` returns nothing.

## Gates

- [ ] The gates of HF-4.1.

## Notes

- Legal documents have no admin read in the API: `use-legal-documents.ts` reads the public member `legalDocument` service (outside the admin tag set).
- Member detail page: `sections` is untyped in the OpenAPI and lacks onBanList, reports made and per-photo screening; those UI bits were dropped (API gap).
- Outside files owned: `apps/web/CLAUDE.md`, `sentry-scrub.ts`, `realtime.ts`, `session-api.ts`, `orval.config.ts`, `pnpm-lock.yaml`, `middleware/admin-auth.global.ts`. Left for HF-4.4/4.5: `scripts/gen` `web:graphql` target and the docs mentioning it, `check-web-api.mjs` admin exemptions.

## Log

- 2026-10-31 todo → in-progress (task/hf-4-2)
- 2026-10-31 in-progress → done (task/hf-4-2): Admin console on generated admin REST services (adminCall + admin-token mutator); admin session routes on REST; villus/graphql/codegen/.graphql removed
