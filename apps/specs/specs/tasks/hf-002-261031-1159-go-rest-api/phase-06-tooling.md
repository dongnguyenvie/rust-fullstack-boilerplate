---
title: "HF-2.6 Tooling: Go check scripts"
id: HF-2.6
kind: phase
plan: HF-2
status: done
area: infra
model: sonnet
brainstorm: no
priority: P0
owner: task/hf-2-6
branch: plan/hf-2
blocked_by: [HF-2.1]
specs: []
created: 2026-10-31
updated: "2026-10-31"
order: 6
started: "2026-10-31"
finished: "2026-10-31"
---

# HF-2.6 Tooling: Go check scripts

Plan: [HF-2](./plan)

## Goal

The REST and Go rules are enforced by scripts, the way `check:dto`, `check:user-data` and
`check:migrations` enforce the NestJS ones today, so later products inherit the guard rails.

## Spec

[HF-2](./plan) *Design* (conventions); the current scripts as models: `REF/scripts/check-dto-names.ts`,
`REF/scripts/check-user-data.ts`, `scripts/check-migrations.mjs`, `scripts/codegen-core-enums.mjs`.

## Files owned

- Create: `apps/api/tools/checkopenapi/`, `tools/checkenums/`, `tools/checkuserdata/`,
  `tools/checkmigrations/` (Go programs, one `main.go` each, shared helpers in `tools/internal/`).
- Modify: `apps/api/package.json` (scripts), `apps/api/README.md` (*Checks* section),
  `packages/core/src/constants/error-code.ts` (add the transport codes), `scripts/lint-spec.mjs`.

## Steps

1. `check:openapi` (reads the document `cmd/openapi` builds, in memory): every operation has an
   `operationId` in camelCase, exactly one tag, staff operations start with `admin` and sit under
   `/v1/admin`, member and public ones do not; request and response bodies are named components
   (no inline object schemas); every operation documents its problem+json errors; no two
   operations share an id; paths kebab-case plural nouns.
2. `check:enums`: every enum in `internal/enum` has the same values as its `packages/core` source
   (parse the TS enums the way `scripts/codegen-core-enums.mjs` does, or read the built
   `packages/core/dist`); error codes in `common/apperror/codes.go` exist in
   `packages/core/src/constants/error-code.ts`.
3. `check:user-data`: every table in `migrations/` with a member reference column is listed in
   `module/users/registry.go` (ENG-129) with purge and export behaviour, and every listed table
   exists. Until HF-2.3 lands the registry may be absent: the check then reports "no registry" and
   exits 0 with a warning.
4. `check:migrations`: goose file names `YYYYMMDDHHMMSS_<module>_<what>.sql`, `-- +goose Up` and
   `Down` present, no edit of a migration already on `origin/master` (diff check like
   `scripts/check-migrations.mjs`).
5. Scripts in `package.json`; README *Checks* lists each with what it enforces and the rule it cites.

## Acceptance

- [ ] Each check fails on a planted violation (try once, revert) and passes on the tree.

## Gates

- [ ] The five commands in [HF-2](./plan) *Gates of every API phase*, plus the four new checks.

## Notes

- From HF-2.1 / HF-2.2 (coordinator): add the transport codes `INTERNAL`, `INVALID_REQUEST`, `VALIDATION_FAILED`, `BAD_REQUEST`, `UNAUTHENTICATED`, `FORBIDDEN`, `METHOD_NOT_ALLOWED`, `NOT_ACCEPTABLE`, `PAYLOAD_TOO_LARGE`, `UNSUPPORTED_MEDIA_TYPE` to `packages/core/src/constants/error-code.ts` (ENG-51, ENG-52) so `check:enums` passes; this file is owned by this phase too. `scripts/lint-spec.mjs` should scan `.go` / `.sql` instead of `.prisma` / `.graphql` (ENG-93): owned by this phase too.

## Log

- 2026-10-31 todo → in-progress (task/hf-2-6)
- 2026-10-31 in-progress → done (task/hf-2-6): check:openapi, check:enums, check:user-data (warns while module/users/registry.go is absent), check:migrations in apps/api/tools; transport codes added to core ErrorCode; lint-spec scans .go/.sql
