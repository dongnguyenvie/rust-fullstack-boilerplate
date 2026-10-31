---
title: "HF-4.2 Web admin console: GraphQL to REST (Orval)"
id: HF-4.2
kind: phase
plan: HF-4
status: in-progress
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

- [ ] `git grep -n -i "villus\|graphql" apps/web` returns nothing.

## Gates

- [ ] The gates of HF-4.1.

## Notes

## Log

- 2026-10-31 todo → in-progress (task/hf-4-2)
