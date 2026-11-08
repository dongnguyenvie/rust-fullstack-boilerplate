---
title: "RB-6.2 Tests: realtime contract, socket flows, listeners, cluster fan-out; close RB-6"
id: RB-6.2
kind: phase
plan: RB-6
status: todo
area: test
model: sonnet
brainstorm: no
priority: P1
owner:
branch:
blocked_by: [RB-6.1, RB-3.12]
specs: [ENG-36, ENG-590, ENG-441]
created: 2026-11-07
updated: "2026-11-08"
order: 2
---

# RB-6.2 Tests: realtime contract, socket flows, listeners, cluster fan-out; close RB-6

Plan: [RB-6](./plan)

## Goal

The socket accepts and refuses like Go, events fan out across two instances over Redis, the three listeners close sockets, and RB-6 is closed (stubs, adapters, success criteria).

## Spec

ENG-36, ENG-590, ENG-441, ENG-570.

## Files owned

- Create: `apps/rust-api/crates/app/tests/realtime_flows.rs`
- Modify: `apps/rust-api/crates/app/tests/go_parity.rs` (refusal of a bad token on both APIs)
- Modify: test stubs in `crates/modules/realtime*/**`; plan *Success criteria* checkboxes

## Operations, tables, jobs, events

- Ops: `realtime`.
- Listeners: `auth.signedOut`, `auth.signedOutEverywhere`, `users.deleted`.

## Steps

1. Socket client (`tokio-tungstenite`, dev-dependency, pinned) against the booted app: good token connects, missing / expired / revoked refused as Go.
2. Publish a catalog event for a member and receive it; two `rb_bin_api` instances on one Redis (container `rb-6-2-redis`): publish on one, receive on the other.
3. Sign out, sign out everywhere, delete account → the socket closes (outbox listener ran).
4. Close: `grep -rn 'test ticket:'` in realtime crates, `TODO(RB-6` gone from adapters, tick the success criteria.

Always: Docker only where it works (RB-1 notes: 01 mini-m4 or 04 lap-m2; a local Postgres on a 557xx port is fine); containers `rb-6-2-*`, removed after. Postgres is migrated with `pnpm --filter api db:migrate` (goose owns the schema, ENG-593), tests read `TEST_DATABASE_URL`. Fill the `#[ignore = "test ticket: …"]` stubs the implementation phases left (`grep -rn 'test ticket:' apps/rust-api/crates/modules`) and the *Tests needed* lines of their Notes before writing new files. A bug in implementation code becomes `pnpm task fix RB-6.2 "<wrong behaviour>" --area rust --test "<file::name>" --expected "…" --actual "…"`; never fix implementation code here; a wrong test is fixed here. Commit `test: <what>`, last line `RB-6.2`; merge `plan/rb-6` (never rebase) before the final gate.

## Acceptance

- [ ] Every success criterion is ticked or listed in Notes with the reason.

## Gates

- [ ] `pnpm --filter rust-api test` (DB suites on, `TEST_DATABASE_URL` set) passes; every remaining ignored test of this scope has a reason or a fix phase.
- [ ] `pnpm check:rust-contract`, `pnpm gates:rust`, `pnpm format:check`.
- [ ] `pnpm typecheck:all`, `pnpm task check`.
- [ ] Before done: merge `plan/rb-6` and run them again. Bugs open: `pnpm task status <id> blocked` (the fix phases are its blockers), never done.

## Notes


## Log
