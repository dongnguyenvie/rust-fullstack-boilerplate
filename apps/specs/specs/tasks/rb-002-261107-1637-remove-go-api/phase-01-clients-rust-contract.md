---
title: "RB-2.1 Clients on the Rust contract: Orval inputs and API checks"
id: RB-2.1
kind: phase
plan: RB-2
status: blocked
area: infra
model: sonnet
brainstorm: no
priority: P1
owner:
branch:
blocked_by: [RB-1.20]
specs: []
created: 2026-11-07
updated: "2026-11-07"
order: 1
---

# RB-2.1 Clients on the Rust contract: Orval inputs and API checks

Plan: [RB-2](./plan)

## Goal

Orval in `apps/web` and `apps/mobile` reads `apps/rust-api/openapi.yaml`; `check:api:web`, `check:api:mobile` and `generate` use it; `check:rust-contract` (Go comparison) is retired.

## Spec

RB-1.2 Rust rules; plan RB-2 *Spec*. Waits for the port plans (plan *Overview*).

## Files owned

- Modify: `apps/web/orval.config.ts`, `apps/mobile/orval.config.ts`, `scripts/check-web-api.mjs`, mobile `check:api`, root `package.json` (`generate`, `typecheck:all`), `scripts/check-generated.mjs`.

## Steps

1. Written in full when the port plans are done (`pnpm task set` / edit before dispatch): the coordinator re-reads the repo then, since paths and scripts will have moved.

## Acceptance

- [ ] The *Goal* holds.

## Gates

- [ ] `pnpm typecheck:all`, the gates of the areas touched, `pnpm format:check`.

## Notes

## Log

- 2026-11-07 todo → blocked: waits for RB-1 and the module-port plans
