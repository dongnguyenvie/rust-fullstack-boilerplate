---
title: "RB-3.9 Module users: read providers for later modules (users_port DTOs)"
id: RB-3.9
kind: phase
plan: RB-3
status: todo
area: rust
model: haiku
brainstorm: no
priority: P1
owner:
branch:
blocked_by: [RB-3.2]
specs: [ENG-567]
created: 2026-11-07
updated: "2026-11-07"
order: 9
---

# RB-3.9 Module users: read providers for later modules (users_port DTOs)

Plan: [RB-3](./plan)

## Goal

`rb_mod_users` exposes the read providers Go serves to other modules (`chats_reads`, `safety_reads`, `support_reads`, `subscriptions_reads`, `notifications_reads`) with their DTOs in `rb_mod_users_port`, so RB-5 and RB-7 phases only write adapters.

## Spec

ENG-567 (upward reads), ENG-583 (DTOs in the port, no traits).

## Files owned

- Create: `apps/rust-api/crates/modules/users/src/app/{chats_reads,safety_reads,support_reads,subscriptions_reads,notifications_reads}.rs`, `apps/rust-api/crates/modules/users/src/infra/notifications_reads.rs` (and other store reads)
- Create: `apps/rust-api/crates/modules/users_port/src/{chats,safety,support,subscriptions,notifications}.rs`
- Modify: `apps/rust-api/crates/modules/users/src/{app/mod.rs,infra/mod.rs}`, `apps/rust-api/crates/modules/users_port/src/lib.rs` (one line each)

## Go to mirror

- `apps/api/module/users/{chats_reads,safety_reads,support_reads,subscriptions_reads,notifications_reads}.go`
- `apps/api/module/users/biz/{chats_reads,safety_reads,support_reads,subscriptions_reads,notifications_reads}.go`
- `apps/api/module/users/storage/notifications_reads.go`
- `apps/api/module/users/port/*.go`

## Operations, tables, jobs, events

- No operation. Tables read: `users`.

## Steps

1. Copy each Go read: method names in snake_case, DTO fields as Go (port structs → `users_port` structs with `serde` only, no traits).
2. One provider struct per consumer (`ChatsReadsProvider`, …) with a constructor on the module (`UsersModule::chats_reads()`), like `appconfig`'s `LegalProvider`.

Always: read the plan's *Design* and *Decisions*, `docs/rust-api-architecture.md` (*Port a Go module*) and the reference module `apps/rust-api/crates/modules/appconfig` first; run `pnpm generate` once so `apps/api/openapi.yaml` exists. Commit on the phase branch (`rust: <what>`, last line the phase id); `git merge plan/rb-3` (never rebase) before the final gate. No database, Docker or dev server. No real tests (ENG-441): each test you would write is a `#[ignore = "test ticket: <scenario>"]` stub next to the code and a line under *Tests needed* in Notes (unit / repo / http / job, file, scenario). Adapters (ENG-570, ENG-583): when the provider is on your base, write the real adapter in `crates/app/src/adapters/<consumer>_<provider>.rs`; otherwise a no-op that returns the neutral value with `// TODO(<provider phase id>)`; replace every `TODO(<this phase id>)` you find. A new library: widely used, never a pre-release, exact pin in `[workspace.dependencies]`, reason in Notes. Small additive edits outside *Files owned* (one `mod` line, one route line) go in Notes. `Cargo.lock` conflicts: take one side, run `cargo check`.

## Acceptance

- [ ] Each Go port method has a Rust provider method with the same inputs and outputs (table in Notes).

## Gates

- [ ] `pnpm gates:rust` (includes `pnpm --filter rust-api check:structure`).
- [ ] `pnpm check:rust-contract`: every operation of this phase is counted as served and equal to Go; none differs.
- [ ] `pnpm --filter rust-api check:enums` and `pnpm --filter rust-api check:schema-names`.
- [ ] Before done: merge `plan/rb-3` and run them again. Work left: `pnpm task status <id> blocked`, never done.

## Notes


## Log
