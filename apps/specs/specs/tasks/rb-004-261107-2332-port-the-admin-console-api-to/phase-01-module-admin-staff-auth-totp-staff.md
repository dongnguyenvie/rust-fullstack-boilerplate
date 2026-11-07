---
title: "RB-4.1 Module admin: staff auth, TOTP, staff validator"
id: RB-4.1
kind: phase
plan: RB-4
status: todo
area: rust
model: opus
brainstorm: no
priority: P1
owner:
branch:
blocked_by: [RB-3.12]
specs: [ADM-1, ADM-4, ACC-80]
created: 2026-11-07
updated: 2026-11-07
order: 1
---

# RB-4.1 Module admin: staff auth, TOTP, staff validator

Plan: [RB-4](./plan)

## Goal

`rb_mod_admin` exists; the eight `admin-auth` operations are served with the Go password hashing, lockout, TOTP (secret encryption, step replay guard, recovery codes) and staff session tokens; the staff validator with the Go RBAC table is bound into `Guards`.

## Spec

ADM-1..7, ACC-80..86; ENG-585, ENG-586, ENG-592.

## Files owned

- Create: `apps/rust-api/crates/modules/admin/**` (`pnpm gen rust:module admin`), `apps/rust-api/crates/modules/admin_port/**`
- Create: `apps/rust-api/crates/app/src/modules/admin.rs`

## Go to mirror

- `apps/api/module/admin/model/{account,constants,errors}.go`
- `apps/api/module/admin/biz/{sign_in,refresh,sign_out,get_me,change_password,totp_setup,totp_confirm,verify_totp,challenge,session,token,validate_token,account,deps}.go`
- `apps/api/module/admin/storage/{accounts,sessions,store}.go`
- `apps/api/module/admin/transport/http/{admin_sign_in,admin_refresh,admin_sign_out,admin_me,admin_change_password,admin_setup_totp,admin_confirm_totp,admin_verify_totp,schemas,routes}.go`
- `apps/api/module/admin/module.go`

## Operations, tables, jobs, events

- Ops: `adminSignIn` POST /v1/admin/auth/sign-in, `adminRefresh` POST /v1/admin/auth/refresh, `adminSignOut` POST /v1/admin/auth/sign-out, `adminMe` GET /v1/admin/me, `adminChangePassword` POST /v1/admin/auth/change-password, `adminSetupTotp` POST /v1/admin/auth/totp/setup, `adminConfirmTotp` POST /v1/admin/auth/totp/confirm, `adminVerifyTotp` POST /v1/admin/auth/totp/verify.
- Tables: `admin_accounts`, `admin_sessions` (incl. `totp_last_step`), `admin_recovery_codes`.
- Audit: `admin.locked` on lockout (through `rb_infra_audit`).

## Steps

1. `pnpm gen rust:module admin`; `pnpm gen rust:operation admin <op> <method> <path relative to /v1>` ×8 (e.g. `pnpm gen rust:operation admin adminSignIn post /admin/auth/sign-in`).
2. Password hashing with `deps.hasher` (argon2, Go parameters: a Go hash verifies in Rust); lockout counts and window as `sign_in.go`; challenge token between password and TOTP as `challenge.go`.
3. TOTP: secret encrypted with `deps.cipher`, period / digits / skew as Go, last-step replay guard, recovery codes hashed like Go; a widely used TOTP crate pinned (or a small RFC 6238 function over `hmac` + `sha1` already in the tree: prefer no new crate if the code is under 40 lines).
4. Staff tokens and sessions as `token.go` / `session.go`; `validate_token.go` → `AdminValidator` impl returning `AdminPrincipal { id, role }`; `deps.guards.bind_admin` in `Module::new`; RBAC check helper `require_role` used by every admin handler.
5. First staff account seeding stays in `rb_bin_cli seed` as Go `cmd/seed` (only if Go seeds an admin; list in Notes).

Always: read the plan's *Design* and *Decisions*, `docs/rust-api-architecture.md` (*Port a Go module*) and the reference module `apps/rust-api/crates/modules/appconfig` first; run `pnpm generate` once so `apps/api/openapi.yaml` exists. Commit on the phase branch (`rust: <what>`, last line the phase id); `git merge plan/rb-4` (never rebase) before the final gate. No database, Docker or dev server. No real tests (ENG-441): each test you would write is a `#[ignore = "test ticket: <scenario>"]` stub next to the code and a line under *Tests needed* in Notes (unit / repo / http / job, file, scenario). Adapters (ENG-570, ENG-583): when the provider is on your base, write the real adapter in `crates/app/src/adapters/<consumer>_<provider>.rs`; otherwise a no-op that returns the neutral value with `// TODO(<provider phase id>)`; replace every `TODO(<this phase id>)` you find. A new library: widely used, never a pre-release, exact pin in `[workspace.dependencies]`, reason in Notes. Small additive edits outside *Files owned* (one `mod` line, one route line) go in Notes. `Cargo.lock` conflicts: take one side, run `cargo check`.

## Acceptance

- [ ] The eight operations equal Go in `check:rust-contract`; argon2 / TOTP parameters listed in Notes next to the Go lines.

## Gates

- [ ] `pnpm gates:rust` (includes `pnpm --filter rust-api check:structure`).
- [ ] `pnpm check:rust-contract`: every operation of this phase is counted as served and equal to Go; none differs.
- [ ] `pnpm --filter rust-api check:enums` and `pnpm --filter rust-api check:schema-names`.
- [ ] Before done: merge `plan/rb-4` and run them again. Work left: `pnpm task status <id> blocked`, never done.

## Notes


## Log
