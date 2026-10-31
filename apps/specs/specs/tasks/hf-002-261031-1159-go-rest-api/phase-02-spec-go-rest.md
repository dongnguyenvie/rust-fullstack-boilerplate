---
title: "HF-2.2 Spec: Go and REST engineering rules"
id: HF-2.2
kind: phase
plan: HF-2
status: done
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
finished: "2026-10-31"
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

- [x] `engineering.md` mentions NestJS, Prisma, BullMQ or GraphQL only inside withdrawn stubs.
- [x] Every kept rule keeps its ID.

## Gates

- [x] `pnpm lint:spec` (0 duplicates), `pnpm check:docs`.

## Notes

- Reworded in place (same ID) every rule naming GraphQL, NestJS, Prisma or BullMQ, client rules
  included (they now state the HF-4 target: Orval layer in `core/api`, `check:api:web` /
  `check:api:mobile`). New: ENG-569 components and drivers, ENG-570 `internal/app/noop.go`,
  ENG-571 wiring, ENG-572 contract file, ENG-573 `check:openapi`, ENG-574 `check:enums`. Withdrawn:
  ENG-353, 430, 479, 482, 487, 496, 546, 547, 552. Other spec files: transport / queue / schema
  wording only; `_index.md` module map now lists `component/*`, `common/*` and a `realtime` row.
- Spec ahead of code, for later tickets: `INVALID_REQUEST` (422) and `INTERNAL` (500) must join
  `ErrorCode` in `packages/core` (ENG-51, ENG-52; HF-2.1 mirrors them in `codes.go`).
  `scripts/lint-spec.mjs` should scan `.go` / `.sql` instead of `.prisma` / `.graphql` (ENG-93).
  `scripts/worker-sync.sh` still runs the root Prisma `check:migrations` (ENG-550, HF-4.4). Web
  builds need `openapi.yaml`, so a clean-checkout host (Cloudflare Pages) needs Go or a prebuilt
  contract (ENG-545, HF-4.4). Mobile `check:structure` must learn the generated hooks for
  ENG-370 / ENG-371 (HF-4.3). Root `CLAUDE.md` rules 2, 4, 7, 8 and `docs/` still name NestJS
  commands (`check:dto`, `db:migrate -- --name`, `users/user-data.registry.ts`): HF-4.5.
- Decisions: realtime auth by first message or `Sec-WebSocket-Protocol` (ENG-37, as HF-3.3);
  body components `FooBarRequest` / `FooBarResponse` (ENG-58, ENG-270 `MeResponse { me }`); enum
  wire values are the core values, so `Locale` is `en` / `vi` (ENG-320, ENG-272); worker mode
  `cmd/api --worker=false` / `cmd/worker` replaces `JOBS_WORKERS` (ENG-488).

## Log

- 2026-10-31 todo → in-progress (task/hf-2-2)
- 2026-10-31 in-progress → done (task/hf-2-2): engineering.md rewritten for Go + REST (ENG-569..574 new, 9 withdrawn, every kept ID reworded in place); other spec files: transport/queue/schema wording
