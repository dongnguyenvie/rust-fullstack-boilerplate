---
title: "HF-4 Clients on REST, NestJS out, boilerplate standard"
id: HF-4
kind: plan
priority: P0
owner:
specs: []
created: 2026-10-31
order: 4
---

# HF-4 Clients on REST, NestJS out, boilerplate standard

## Overview

The web app (member app and admin console) and the mobile app talk to the Go API only through a
service layer generated from its `openapi.yaml`, realtime included; the last NestJS / GraphQL /
Prisma traces leave the tooling; and the repo is documented and guarded well enough to be the
boilerplate later products fork (`docs/new-project.md` rewritten for the Go stack).

## Spec

The whole spec (business rules unchanged) and the Go / REST engineering rules of HF-2.2.

## Design

- **One standard for both apps**, the REST counterpart of the GraphQL codegen. Contract:
  `apps/api/openapi.yaml` (`pnpm --filter api openapi`). Each app has `orval.config.ts` (Orval,
  latest): `input` = that YAML with `filters.tags` = the tags the app uses (web member app: member
  tags; web admin console: `admin-*`; mobile: member tags), `output.mode: tags-split`,
  `client: vue-query` (web) / `react-query` (mobile), `httpClient: fetch`, `override.mutator` = the
  app's one fetch wrapper. Output in `app/core/api/__generated__/<tag>/` (web) and
  `src/core/api/__generated__/<tag>/` (mobile): typed services, query / mutation hooks, models;
  gitignored, made by `pnpm --filter <app> api:generate` (part of `pnpm generate`).
- **The wrapper** (`core/api/client.ts`): base URL, bearer, refresh on 401 with the session store,
  `Accept-Language`, problem+json to the existing error mapping by `code`. Features call only
  generated hooks / services; no hand-written URL or `fetch` to the API outside `core/api`.
- **Realtime** (`core/api/realtime.ts`): one WebSocket to `/v1/realtime`, reconnect with backoff,
  typed events from the generated models; feature hooks subscribe by event `type` and update the
  query cache. Replaces graphql-ws.
- **Guard**: `check:api` per app (replacing `check:graphql`) fails on a direct `fetch` / WebSocket to
  the API outside `core/api`, on an import of `__generated__` internals other than the tag modules,
  and on a generated tag no feature uses.

## Phases

| Phase | Title | Area | Model | Brainstorm | Blocked by |
|---|---|---|---|---|---|
| [HF-4.1](./phase-01-web-member-rest) | Web member app: GraphQL to REST (Orval), realtime client | web | sonnet | no | HF-2.3, HF-2.4, HF-2.5, HF-3.1, HF-3.2, HF-3.3, HF-3.4, HF-3.5 |
| [HF-4.2](./phase-02-web-admin-rest) | Web admin console: GraphQL to REST (Orval) | web | sonnet | no | HF-4.1 |
| [HF-4.3](./phase-03-mobile-rest) | Mobile: GraphQL to REST (Orval), realtime client | mobile | sonnet | no | HF-2.3, HF-2.4, HF-2.5, HF-3.1, HF-3.2, HF-3.3, HF-3.4, HF-3.5 |
| [HF-4.4](./phase-04-cutover) | Cutover: gates, generators, containers without NestJS | infra | opus | no | HF-4.1, HF-4.2, HF-4.3 |
| [HF-4.5](./phase-05-docs-standard) | Docs: the Go boilerplate standard | docs | sonnet | no | HF-4.4, HF-2.2 |
| [HF-4.6](./phase-06-tests) | Tests: full gates, e2e web smoke, API and worker boot | test | sonnet | no | HF-2.7, HF-3.6, HF-4.1, HF-4.2, HF-4.3, HF-4.4, HF-4.5, HF-4.7, HF-4.8, HF-4.9, HF-4.10, HF-4.11, HF-4.12 |
| [HF-4.7](./phase-07-fix-admin-api-gaps-no-admin) | Fix: Admin API gaps: no admin read of legal documents; adminUser detail sections are untyped in OpenAPI and miss onBanList, reports made by the member and per-photo screening | api | sonnet | no | — |
| [HF-4.8](./phase-08-fix-web-admin-uses-the-member) | Fix: Web admin uses the member legal service and dropped the member detail bits (ban list, reports made, photo screening) for lack of typed API | web | sonnet | no | HF-4.7 |
| [HF-4.9](./phase-09-fix-reports-tab-vue-uses-nuxtlink) | Fix: reports-tab.vue uses NuxtLink without an explicit import (check:web-structure R6), so web check-types fails | web | haiku | no | — |
| [HF-4.10](./phase-10-fix-pnpm-gen-api-operation-api) | Fix: pnpm gen api:operation / api:job / api:event cannot extend the 17 hand-written modules (no gen markers), and dead NestJS configs remain in packages/eslint-config (nest.js, ./nest-js) and packages/jest-config (src/nest.ts, ./nest) | infra | sonnet | no | — |
| [HF-4.11](./phase-11-fix-api-cors-rejects-the-web) | Fix: API CORS rejects the web and mobile clients' x-platform / x-device-id headers: every browser call to the API is blocked | api | haiku | no | — |
| [HF-4.12](./phase-12-fix-pnpm-filter-api-seed-demo) | Fix: pnpm --filter api seed:demo fails: demo member insert passes interested_in as a record instead of text[] | api | haiku | no | — |
<!-- phases:end -->

## Success criteria

- [ ] No GraphQL, NestJS or Prisma dependency, file or script left; `pnpm typecheck:all` green.
- [ ] Web and mobile sign in, swipe, match, chat in realtime, and the admin console works, against
      the Go API (HF-4.6).
- [ ] A new product can fork the repo and follow `docs/new-project.md` alone.

## Out of scope

- Redis drivers; new product features.

## Open questions

-
