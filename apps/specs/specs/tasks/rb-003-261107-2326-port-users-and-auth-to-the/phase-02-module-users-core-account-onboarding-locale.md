---
title: "RB-3.2 Module users core: account, onboarding, locale, directory, AuthMember provider"
id: RB-3.2
kind: phase
plan: RB-3
status: todo
area: rust
model: sonnet
brainstorm: no
priority: P1
owner:
branch:
blocked_by: [RB-3.1]
specs: [ACC-100, ACC-180, ACC-190]
created: 2026-11-07
updated: "2026-11-07"
order: 2
---

# RB-3.2 Module users core: account, onboarding, locale, directory, AuthMember provider

Plan: [RB-3](./plan)

## Goal

`rb_mod_users` and `rb_mod_users_port` exist (generator), serve `me`, `updateOnboarding`, `completeOnboarding`, `updateLocale`, `members`, `member` behind `MemberAuth`, publish `users.onboarded`, and expose the `AuthMember` provider (find, create, set name, touch last active) auth will adapt.

## Spec

ACC-20 (member status), ACC-100..108 (users API), ACC-180..183 (onboarding), ACC-190..195 (directory), APP-1..7 (locale); ENG-582, ENG-583, ENG-586, ENG-589.

## Files owned

- Create: `apps/rust-api/crates/modules/users/**`, `apps/rust-api/crates/modules/users_port/**` (`pnpm gen rust:module users`; the port crate is created by the first `pnpm gen rust:event users …`)
- Create: `apps/rust-api/crates/app/src/modules/users.rs` (generator)

## Go to mirror

- `apps/api/module/users/model/*` (entities, constants, errors, events)
- `apps/api/module/users/biz/{my_account,update_onboarding,complete_onboarding,update_locale,member_directory,members,first_name,auth_reads}.go`
- `apps/api/module/users/storage/{users,store,auth_reads}.go`
- `apps/api/module/users/transport/http/{me,update_onboarding,complete_onboarding,update_locale,member_directory,member,schemas,routes}.go`
- `apps/api/module/users/port/{port,auth_reads,events}.go`

## Operations, tables, jobs, events

- Ops: `me` GET /v1/me, `updateOnboarding` PATCH /v1/me, `completeOnboarding` POST /v1/me/onboarding/complete, `updateLocale` PUT /v1/me/locale, `members` GET /v1/members, `member` GET /v1/members/{memberId}.
- Tables: `users` (read / write).
- Events: `users.onboarded` (topic + payload in `users_port`, `pnpm gen rust:event users onboarded`).
- Consumer traits (no-op until ported): photos first photo URLs `TODO(RB-7.3)`, safety blocked ids `TODO(RB-7.2)`, auth consent check `TODO(RB-3.3)`.

## Steps

1. `pnpm gen rust:module users`; then `pnpm gen rust:operation users <op> <method> <path relative to /v1>` for the six operations (e.g. `pnpm gen rust:operation users me get /me`); `pnpm gen rust:event users onboarded` creates `users_port`.
2. Domain: the `users` row entity (every column the Go storage reads), member status, constants and errors over the shared codes; the Go `first_name` rules.
3. Repository on `users` in `infra/` (runtime `sqlx::query_as`, `Conn`); directory paging `{ data, pageInfo }` on `first` / `after` like Go (cursor encoding identical).
4. Use cases one per file; `completeOnboarding` publishes `users.onboarded` in its transaction (`pnpm gen rust:event users onboarded`).
5. `users_port`: `AuthMember` DTO and the onboarded topic / payload; `app/auth_members.rs`: the provider struct (`AuthMembersProvider`) RB-3.3 adapts.
6. Handlers with `MemberAuth`, schemas with the Go names (`#[schema(as = …)]`), problem codes as Go.

Always: read the plan's *Design* and *Decisions*, `docs/rust-api-architecture.md` (*Port a Go module*) and the reference module `apps/rust-api/crates/modules/appconfig` first; run `pnpm generate` once so `apps/api/openapi.yaml` exists. Commit on the phase branch (`rust: <what>`, last line the phase id); `git merge plan/rb-3` (never rebase) before the final gate. No database, Docker or dev server. No real tests (ENG-441): each test you would write is a `#[ignore = "test ticket: <scenario>"]` stub next to the code and a line under *Tests needed* in Notes (unit / repo / http / job, file, scenario). Adapters (ENG-570, ENG-583): when the provider is on your base, write the real adapter in `crates/app/src/adapters/<consumer>_<provider>.rs`; otherwise a no-op that returns the neutral value with `// TODO(<provider phase id>)`; replace every `TODO(<this phase id>)` you find. A new library: widely used, never a pre-release, exact pin in `[workspace.dependencies]`, reason in Notes. Small additive edits outside *Files owned* (one `mod` line, one route line) go in Notes. `Cargo.lock` conflicts: take one side, run `cargo check`.

## Acceptance

- [ ] The six operations appear in `pnpm --filter rust-api openapi` equal to Go (`pnpm check:rust-contract`).

## Gates

- [ ] `pnpm gates:rust` (includes `pnpm --filter rust-api check:structure`).
- [ ] `pnpm check:rust-contract`: every operation of this phase is counted as served and equal to Go; none differs.
- [ ] `pnpm --filter rust-api check:enums` and `pnpm --filter rust-api check:schema-names`.
- [ ] Before done: merge `plan/rb-3` and run them again. Work left: `pnpm task status <id> blocked`, never done.

## Notes


## Log
