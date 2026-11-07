---
title: "RB-4.4 Module admin: member search and member detail"
id: RB-4.4
kind: phase
plan: RB-4
status: todo
area: rust
model: sonnet
brainstorm: no
priority: P1
owner:
branch:
blocked_by: [RB-4.1]
specs: [ADM-8, ADM-11]
created: 2026-11-07
updated: "2026-11-07"
order: 4
---

# RB-4.4 Module admin: member search and member detail

Plan: [RB-4](./plan)

## Goal

`adminUsers` and `adminUser` are served with the Go search filters, paging and the member detail composed from users, auth (sessions, identities), moderation, safety, subscriptions reads (no-op adapters where not ported).

## Spec

ADM-8..14; ENG-567, ENG-570.

## Files owned

- Create: `apps/rust-api/crates/modules/admin/src/app/{search_users,get_user_detail,moderation_reads,notifications_reads}.rs`
- Create: `apps/rust-api/crates/modules/admin/src/http/{admin_users,admin_user}.rs`
- Create: `apps/rust-api/crates/modules/admin/src/infra/moderation_reads.rs`
- Create: `apps/rust-api/crates/app/src/adapters/admin_users.rs` (users / auth real; moderation TODO(RB-7.6), safety TODO(RB-7.2), subscriptions TODO(RB-7.8))

## Go to mirror

- `apps/api/module/admin/biz/{search_users,get_user_detail,moderation_reads,notifications_reads}.go`
- `apps/api/module/admin/moderation_reads.go`, `apps/api/module/admin/notifications_reads.go`
- `apps/api/module/admin/storage/moderation_reads.go`
- `apps/api/module/admin/port/*.go`
- `apps/api/module/admin/transport/http/{admin_users,admin_user}.go`
- `apps/api/internal/app/adapters_admin.go`

## Operations, tables, jobs, events

- Ops: `adminUsers` GET /v1/admin/users, `adminUser` GET /v1/admin/users/{id}.
- Providers exposed (DTOs in `admin_port`): moderation reads (staff names) and notifications reads, for RB-5.5 and RB-7.6.

## Steps

1. `pnpm gen rust:operation admin adminUsers get /admin/users` and `adminUser get /admin/users/{id}`.
2. Consumer traits for the member-facing reads; the adapter file holds one slot per provider module.
3. Expose `ModerationReadsProvider` and `NotificationsReadsProvider` like Go `admin/port`.

Always: read the plan's *Design* and *Decisions*, `docs/rust-api-architecture.md` (*Port a Go module*) and the reference module `apps/rust-api/crates/modules/appconfig` first; run `pnpm generate` once so `apps/api/openapi.yaml` exists. Commit on the phase branch (`rust: <what>`, last line the phase id); `git merge plan/rb-4` (never rebase) before the final gate. No database, Docker or dev server. No real tests (ENG-441): each test you would write is a `#[ignore = "test ticket: <scenario>"]` stub next to the code and a line under *Tests needed* in Notes (unit / repo / http / job, file, scenario). Adapters (ENG-570, ENG-583): when the provider is on your base, write the real adapter in `crates/app/src/adapters/<consumer>_<provider>.rs`; otherwise a no-op that returns the neutral value with `// TODO(<provider phase id>)`; replace every `TODO(<this phase id>)` you find. A new library: widely used, never a pre-release, exact pin in `[workspace.dependencies]`, reason in Notes. Small additive edits outside *Files owned* (one `mod` line, one route line) go in Notes. `Cargo.lock` conflicts: take one side, run `cargo check`.

## Acceptance

- [ ] Both operations equal Go in `check:rust-contract`; filters listed in Notes.

## Gates

- [ ] `pnpm gates:rust` (includes `pnpm --filter rust-api check:structure`).
- [ ] `pnpm check:rust-contract`: every operation of this phase is counted as served and equal to Go; none differs.
- [ ] `pnpm --filter rust-api check:enums` and `pnpm --filter rust-api check:schema-names`.
- [ ] Before done: merge `plan/rb-4` and run them again. Work left: `pnpm task status <id> blocked`, never done.

## Notes

- Shared one-line edits (RB-4.2 / RB-4.3 run beside this phase): `mod` and route lines; list them here.


## Log
