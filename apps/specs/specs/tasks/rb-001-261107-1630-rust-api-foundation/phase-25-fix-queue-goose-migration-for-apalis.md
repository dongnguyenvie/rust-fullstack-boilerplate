---
title: "RB-1.25 Fix: queue: goose migration for apalis tables, QUEUE_DRIVER=postgres"
id: RB-1.25
kind: phase
plan: RB-1
status: todo
area: rust
model: haiku
brainstorm: no
priority: P0
owner:
branch:
blocked_by: [RB-1.24]
fixes: RB-1.20
specs: []
created: 2026-11-07
updated: "2026-11-07"
order: 25
---

# RB-1.25 Fix: queue: goose migration for apalis tables, QUEUE_DRIVER=postgres

Plan: [RB-1](./plan) · found by [RB-1.20](./phase-20-tests)

## Bug

- Failing test: <!-- the failing test: file and name, or the command -->
- Expected: one goose migration in apps/api/migrations (pnpm --filter api db:new queue_apalis_tables sql) with the apalis-sql 0.7.4 schema copied from its migrations; rb_infra_queue does not run apalis migrations at boot; config accepts postgres for QUEUE_DRIVER with its refusals; pnpm --filter api check:migrations passes
- Actual: the apalis-sql tables have no goose migration (Go owns the schema during the port) and rb_kernel_config does not accept QUEUE_DRIVER=postgres: no migration, postgres not accepted

## Files owned

- Modify: <!-- the implementation files the fix touches; not the tests -->

## Steps

1. Reproduce from the failing test above (read it; run only that test if it is quick).
2. Fix the implementation code, never the test; a wrong test goes in *Notes* for RB-1.20.
3. A failure caused by the environment (a missing generated file, a service not running) is not this
   bug: rebuild it and say so in *Notes*.

## Gates

- [ ] <!-- fast checks only (`pnpm gates:rust`); RB-1.20 reruns the tests -->

## Notes

## Log
