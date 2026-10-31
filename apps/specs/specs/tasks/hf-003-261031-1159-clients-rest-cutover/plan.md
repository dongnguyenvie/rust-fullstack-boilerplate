---
title: "HF-3 Clients on REST, NestJS out"
id: HF-3
kind: plan
priority: P0
owner:
specs: []
created: 2026-10-31
order: 3
---

# HF-3 Clients on REST, NestJS out

## Overview

The web app and the mobile app lose the dating features (`docs/new-project.md` §2, §3.9) and talk
to the Go REST API of [HF-2](../hf-002-261031-1159-go-rest-api/plan) through a client generated
from its OpenAPI document; then NestJS, Prisma and GraphQL leave the repo and `apps/api-go` becomes
`apps/api`.

## Spec

Kept spec files (`accounts.md`, `admin.md`, `app-settings.md`, `notifications.md`, `web.md`,
`web-shell.md`) and the Go / REST rules of HF-2.2. The binding design of the API is HF-2's *Design*.

## Design

- **Strip first** (HF-3.1, HF-3.2): delete the business features, pages, routes, i18n namespaces,
  native plugins exactly as `docs/new-project.md` §2 *Web* / *Mobile* and §3.9, still on GraphQL
  (codegen against the NestJS schema keeps the gates meaningful). Landing: web page `app/home`,
  mobile tab `(tabs)/home`; every `discover` default repointed (pitfall 9).
- **REST service layer, one standard for both apps** (HF-3.3, HF-3.4), the counterpart of the
  GraphQL codegen: the contract is `apps/api-go/openapi.yaml` (`pnpm --filter api-go openapi`).
  Each app has `orval.config.ts` (Orval, latest): `input` = that YAML with `filters.tags` = the tags
  the app uses (web: member + `admin-*`; mobile: member only), `output.mode: tags-split`,
  `client: vue-query` (web) / `react-query` (mobile), `httpClient: fetch`, `override.mutator` = the
  app's one fetch wrapper. Output: `app/core/api/__generated__/<tag>/` (web) and
  `src/core/api/__generated__/<tag>/` (mobile): typed service functions, query / mutation hooks and
  models, gitignored, made by `pnpm --filter <app> api:generate` (part of `pnpm generate`). The
  wrapper (`core/api/client.ts`): base URL, bearer, refresh on 401 with the session store,
  `Accept-Language`, problem+json to the existing error mapping by `code`. Features call only the
  generated hooks / services; no hand-written URL or `fetch` to the API outside `core/api`. A check
  `check:api` per app (replacing `check:graphql`) fails on a direct `fetch` to the API outside
  `core/api` and on an unused generated tag.
- **Cutover** (HF-3.5): `apps/api` (NestJS) deleted, `git mv apps/api-go apps/api`, package name
  `api`; root scripts, turbo, `typecheck:all`, `generate`, `check:generated`, docker / CI, `pnpm gen`
  API targets, `scripts/e2e-web`, `packages/core` trimmed, `tasks.config.json` (`fastChecks`,
  `worktreeSetup`), `CLAUDE.md` files and `docs/*` updated.

## Phases

| Phase | Title | Area | Model | Brainstorm | Blocked by |
|---|---|---|---|---|---|
| [HF-3.1](./phase-01-web-strip) | Web: business features out | web | sonnet | no | — |
| [HF-3.2](./phase-02-mobile-strip) | Mobile: business features out | mobile | sonnet | no | — |
| [HF-3.3](./phase-03-web-rest) | Web: GraphQL to REST client | web | sonnet | no | HF-3.1, HF-2.3, HF-2.4, HF-2.5 |
| [HF-3.4](./phase-04-mobile-rest) | Mobile: GraphQL to REST client | mobile | sonnet | no | HF-3.2, HF-2.3, HF-2.4, HF-2.5 |
| [HF-3.5](./phase-05-cutover) | Cutover: NestJS out, apps/api is Go, tooling and docs | infra | sonnet | no | HF-2.2, HF-2.6, HF-3.3, HF-3.4 |
| [HF-3.6](./phase-06-tests) | Tests: full gates, e2e web smoke, API boots | test | sonnet | no | HF-2.6, HF-3.1, HF-3.2, HF-3.3, HF-3.4, HF-3.5 |
<!-- phases:end -->

## Success criteria

- [ ] No GraphQL, NestJS or Prisma dependency or file left; `pnpm typecheck:all` green.
- [ ] Web and mobile sign in, show home, settings, support and admin console against the Go API
      (HF-3.6).

## Out of scope

- Product rename and new branding (new-project.md §3.3); new business features.

## Open questions

-
