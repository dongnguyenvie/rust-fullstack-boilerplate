---
title: "RB-1.20 Tests: kernel, infra drivers, wiring, appconfig, checks"
id: RB-1.20
kind: phase
plan: RB-1
status: todo
area: test
model: sonnet
brainstorm: no
priority: P0
owner:
branch:
blocked_by: [RB-1.1, RB-1.2, RB-1.3, RB-1.4, RB-1.5, RB-1.6, RB-1.7, RB-1.8, RB-1.9, RB-1.10, RB-1.11, RB-1.12, RB-1.13, RB-1.14, RB-1.15, RB-1.16, RB-1.17, RB-1.18, RB-1.19, RB-1.21, RB-1.22, RB-1.23, RB-1.24, RB-1.25, RB-1.26, RB-1.27, RB-1.28]
specs: []
created: 2026-11-07
updated: "2026-11-07"
order: 20
---

# RB-1.20 Tests: kernel, infra drivers, wiring, appconfig, checks

Plan: [RB-1](./plan)

## Goal

Close RB-1: the three test phases (RB-1.29, RB-1.30, RB-1.31) and every fix phase are merged, nothing is left skipped without a reason, and the whole foundation boots and passes together.

## Spec

RB-1.2 rules; ENG-441, ENG-565. Read the plan *Success criteria*.

## Files owned

- Modify: test files only; plan *Success criteria* checkboxes in `plan.md`.

## Steps

1. `grep -rn 'test ticket:' apps/rust-api` lists every stub still ignored: each has a reason in its attribute, or it is a gap (then add a `pnpm task fix`).
2. Boot `rb_bin_api` in `single` mode on memory drivers with a Postgres container (goose migrated): `/healthz`, `/readyz`, the three appconfig operations; boot `rb_bin_api --worker=false` beside `rb_bin_worker` in `cluster` mode with Redis; `pnpm --filter rust-api openapi`. Use container names `rb1-20-*`, ports 557xx; remove them after.
3. Tick the *Success criteria* of the plan that hold; list any that do not.
4. Docker only on 01 mini-m4 or 04 lap-m2. Commit on `task/rb-1-20` (`test: <what>`, last line `RB-1.20`), merge `origin/plan/rb-1` (never rebase) before the final gate.

## Acceptance

- [ ] Every *Success criteria* checkbox of the plan is ticked or listed in Notes as open with the reason.

## Gates

- [ ] `pnpm typecheck:all`, `pnpm --filter rust-api test`, `pnpm gen:check`, `pnpm format:check`. Work left: `pnpm task status RB-1.20 blocked`, never done.

## Notes
- From RB-1.8: the cache/pubsub contract stubs need driver factories (memory, redis when REDIS_URL is set) supplied by the test phase. (from RB-1.8)
- From RB-1.25: run pnpm --filter api db:migrate on an empty database (the apalis migration 20261107102247_queue_apalis_tables.sql was never executed) and a postgres enqueue/dequeue through rb_infra_queue on the app pool. (from RB-1.25)
- From RB-1.18: run the full pnpm gen:check once (the worker did not, it is slow); it samples every rust target. (from RB-1.18)

## Log
