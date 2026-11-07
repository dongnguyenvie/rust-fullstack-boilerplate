---
title: "RB-2.2 Schema on sqlx migrations: one baseline, cli migrate, Rust seed"
id: RB-2.2
kind: phase
plan: RB-2
status: blocked
area: rust
model: opus
brainstorm: no
priority: P1
owner:
branch:
blocked_by: [RB-1.20]
specs: []
created: 2026-11-07
updated: "2026-11-07"
order: 2
---

# RB-2.2 Schema on sqlx migrations: one baseline, cli migrate, Rust seed

Plan: [RB-2](./plan)

## Goal

The schema lives in `apps/rust-api/migrations` as sqlx migrations: one new baseline equal to the final goose schema (no deployed database yet), `rb_bin_cli migrate` and `seed`, `db:migrate` / `db:new` scripts; `check:migrations` / `check:user-data` ported if not already.

## Spec

RB-1.2 Rust rules; plan RB-2 *Spec*. Waits for the port plans (plan *Overview*).

## Files owned

- Create: `apps/rust-api/migrations/**`.
- Modify: `rb_bin_cli`, `apps/rust-api/package.json`, `scripts/setup.mjs`, `scripts/e2e-web/smoke.mjs` (migrate step).

## Steps

1. Written in full when the port plans are done (`pnpm task set` / edit before dispatch): the coordinator re-reads the repo then, since paths and scripts will have moved.

## Acceptance

- [ ] The *Goal* holds.

## Gates

- [ ] `pnpm typecheck:all`, the gates of the areas touched, `pnpm format:check`.

## Notes

## Log

- 2026-11-07 todo → blocked: waits for RB-1 and the module-port plans
