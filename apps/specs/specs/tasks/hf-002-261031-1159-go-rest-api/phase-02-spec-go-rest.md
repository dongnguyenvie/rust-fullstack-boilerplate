---
title: "HF-2.2 Spec: Go and REST engineering rules"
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

# HF-2.2 Spec: Go and REST engineering rules

Plan: [HF-2](./plan)

## Goal

`engineering.md` states the Go and REST rules of the [HF-2](./plan) *Design* instead of the NestJS,
Prisma, BullMQ and GraphQL ones, precisely enough that a later product forked from this repo follows
them alone. Business rules do not change.

## Spec

`apps/specs/specs/heart-flint/engineering.md`, `_index.md` *Spec conventions* (stubs, ENG-540).

## Files owned

- Modify: `apps/specs/specs/heart-flint/engineering.md`; in the other spec files only wording that
  names GraphQL / NestJS mechanics (an operation stays the same name, now a REST `operationId`).

## Steps

1. List every ENG rule naming GraphQL, Apollo, resolvers, DTO names, `check:dto`, NestJS modules /
   providers / DI, `MODULE_LAYER` (ENG-471), BullMQ lanes (ENG-482..488), Prisma (ENG-400, 401,
   129), `pnpm gen` API targets (ENG-510), ENG-58..66.
2. Reword in place (same ID) when the intent stays: e.g. ENG-58..66 become the REST contract
   (operationId camelCase = old operation name, one tag per module, `admin` prefix and `/v1/admin`,
   named request / response schemas, `{ data, pageInfo }`, problem+json with `code`, clients send
   only Orval-generated calls); ENG-400 goose migrations; ENG-129 the member-data registry in
   `module/users/registry.go`; ENG-471 the layer rules of `check:structure`; ENG-482..488 the
   `queue` component and its job naming; ENG-510 the Go generators (built in HF-4.4).
3. Withdraw (`| ID | (withdrawn) |`) what no longer applies; new rules (components and drivers,
   consumer-declared interfaces, `internal/app/noop.go`, realtime envelope, check scripts of
   HF-2.6) take the next free numbers.
4. Each rule names the command that enforces it, when there is one.

## Acceptance

- [ ] `engineering.md` mentions NestJS, Prisma, BullMQ or GraphQL only inside withdrawn stubs.
- [ ] Every kept rule keeps its ID.

## Gates

- [ ] `pnpm lint:spec` (0 duplicates), `pnpm check:docs`.

## Notes

## Log

- 2026-10-31 todo → in-progress (task/hf-2-2)
