---
title: "RB-2.5 Tests: full suite and web smoke on the Rust API only"
id: RB-2.5
kind: phase
plan: RB-2
status: blocked
area: test
model: sonnet
brainstorm: no
priority: P1
owner:
branch:
blocked_by: [RB-2.1, RB-2.2, RB-2.3, RB-2.4]
specs: []
created: 2026-11-07
updated: "2026-11-07"
order: 5
---

# RB-2.5 Tests: full suite and web smoke on the Rust API only

Plan: [RB-2](./plan)

## Goal

The full suite passes on the Rust API alone: `pnpm verify`, `pnpm --filter rust-api test` with the DB suites, `pnpm e2e:web` against `rb_bin_api`, the worker boots in cluster mode, `pnpm typecheck:all` with no Go toolchain installed.

## Spec

RB-1.2 Rust rules; plan RB-2 *Spec*. Waits for the port plans (plan *Overview*).

## Files owned

- Modify: tests and smoke scripts only; bugs become `pnpm task fix RB-2.5 ...`.

## Steps

1. Written in full when the port plans are done (`pnpm task set` / edit before dispatch): the coordinator re-reads the repo then, since paths and scripts will have moved.

## Acceptance

- [ ] The *Goal* holds.

## Gates

- [ ] `pnpm typecheck:all`, the gates of the areas touched, `pnpm format:check`.

## Notes

## Log

- 2026-11-07 todo → blocked: waits for RB-1 and the module-port plans
