---
title: "HF-2.2 Spec: foundation only, Go and REST rules"
id: HF-2.2
kind: phase
plan: HF-2
status: in-progress
area: spec
model: opus
brainstorm: no
priority: P0
owner: task/hf-2-2
branch: plan/hf-2
blocked_by: []
specs: []
created: 2026-10-31
updated: "2026-10-31"
order: 2
started: "2026-10-31"
---

# HF-2.2 Spec: foundation only, Go and REST rules

Plan: [HF-2](./plan)

## Goal

The spec describes the foundation only and an API in Go with REST + OpenAPI: business spec files
are gone, kept files withdraw their business rules, and `engineering.md` states the Go and REST
rules of the [HF-2](./plan) *Design* instead of the NestJS and GraphQL ones.

## Spec

`docs/new-project.md` §3.11 (spec part) and pitfall 12; `_index.md` *Spec conventions* (withdrawn
stubs, ENG-540, ENG-562).

## Files owned

- Modify / delete: `apps/specs/specs/heart-flint/*.md` (not `tasks/`), `scripts/strip-terms.mjs`
  only if a kept term must move to `ALLOW`.

## Steps

1. Delete `profile.md`, `discovery.md`, `matching.md`, `chat.md`, `safety.md`, `moderation.md`,
   `subscriptions.md`.
2. In `accounts.md`, `admin.md`, `notifications.md`, `web.md`, `web-shell.md`, `app-settings.md`:
   withdraw the rules of removed features as `| ID | (withdrawn) |` stubs; keep IDs of kept rules.
   Onboarding: the minimal name step of the plan *Decisions*.
3. `engineering.md`: rewrite the API rules. GraphQL rules (ENG-58..66 and others naming GraphQL,
   Apollo, resolvers, DTO names, `check:dto`) become REST + OpenAPI rules (operation ids, paths,
   problem+json errors, pages, admin prefix, clients use only the generated OpenAPI client).
   NestJS rules (modules, providers, `MODULE_LAYER` / ENG-471, BullMQ lanes ENG-482..488, Prisma
   ENG-400/401/129, generators ENG-510 for the API) become the Go rules of the plan (layers,
   components with drivers, goose migrations, `internal/app/modules.go`, `check:structure`, gates).
   Reword a rule in place when its intent stays (same ID); withdraw it when it no longer applies;
   new rules take the next free number.
4. `_index.md`: product line says "foundation boilerplate"; module map and glossary without the
   dating modules; keep *Spec conventions*.

## Acceptance

- [ ] No spec file mentions GraphQL, NestJS, Prisma or BullMQ except in withdrawn context.
- [ ] Every kept rule keeps its ID; every removed rule is a stub.

## Gates

- [ ] `pnpm lint:spec` (0 duplicates; undefined IDs cited from `apps/api` are expected until HF-3.5)
- [ ] `pnpm check:strip apps/specs`

## Notes

## Log

- 2026-10-31 todo → in-progress (task/hf-2-2)
