---
title: "RB-3.3 Module auth core: sessions, consent, member token validator, auth events"
id: RB-3.3
kind: phase
plan: RB-3
status: todo
area: rust
model: opus
brainstorm: no
priority: P1
owner:
branch:
blocked_by: [RB-3.2]
specs: [ACC-25, ACC-30, ACC-90]
created: 2026-11-07
updated: "2026-11-07"
order: 3
---

# RB-3.3 Module auth core: sessions, consent, member token validator, auth events

Plan: [RB-3](./plan)

## Goal

`rb_mod_auth` and `rb_mod_auth_port` exist, the session issuer (access + refresh with the Go token format), `mySessions`, `refreshSession`, `revokeSession`, `signOut`, `signOutEverywhere`, `acceptConsent` are served, the member validator is bound into `Guards`, and `auth.signedUp`, `auth.signedOut`, `auth.signedOutEverywhere` are published like Go.

## Spec

ACC-25..27 (consent), ACC-30.. (sessions), ACC-90..96; ENG-567, ENG-585, ENG-586, ENG-589.

## Files owned

- Create: `apps/rust-api/crates/modules/auth/**`, `apps/rust-api/crates/modules/auth_port/**` (`pnpm gen rust:module auth`; the port crate by the first `pnpm gen rust:event auth …`)
- Create: `apps/rust-api/crates/app/src/modules/auth.rs`
- Create: `apps/rust-api/crates/app/src/adapters/auth_users.rs`, `apps/rust-api/crates/app/src/adapters/auth_appconfig.rs`, `apps/rust-api/crates/app/src/adapters/auth_moderation.rs` (no-op TODO(RB-7.6)), `apps/rust-api/crates/app/src/adapters/auth_subscriptions.rs` (no-op TODO(RB-7.8))

## Go to mirror

- `apps/api/module/auth/model/{session,consent,constants,events,errors}.go`
- `apps/api/module/auth/biz/{session_issuer,start_session,refresh_session,revoke_session,revoke_all_sessions,sign_out,sign_out_everywhere,my_sessions,validate_member_token,member_rules,consents,accept_consent,has_current_consent,restore_token,members,users_reads,subscriptions_reads,deps}.go`
- `apps/api/module/auth/storage/{sessions,consents,store,users_reads,subscriptions_reads}.go`
- `apps/api/module/auth/transport/http/{my_sessions,refresh_session,revoke_session,sign_out,sign_out_everywhere,accept_consent,schemas,routes}.go`
- `apps/api/module/auth/port/*`
- `apps/api/internal/app/adapters_auth.go`

## Operations, tables, jobs, events

- Ops: `mySessions` GET /v1/auth/sessions, `refreshSession` POST /v1/auth/sessions/refresh, `revokeSession` DELETE /v1/auth/sessions/{id}, `signOut` POST /v1/auth/sign-out, `signOutEverywhere` POST /v1/auth/sign-out-everywhere, `acceptConsent` POST /v1/auth/consent.
- Tables: `sessions`, `consents`.
- Events: `auth.signedUp`, `auth.signedOut`, `auth.signedOutEverywhere` (topics + payloads in `auth_port`, Go field names).
- Providers for users (RB-3.6 / RB-3.7 adapt): start session, revoke all sessions, has current consent, redeem restore token.

## Steps

1. `pnpm gen rust:module auth`; `pnpm gen rust:operation` for the six operations; `pnpm gen rust:event auth signedUp|signedOut|signedOutEverywhere`.
2. Session issuer on `deps.tokens` (RS256, Go claims, TTLs from config like Go); refresh token rotation and reuse detection exactly as `refresh_session.go`; device and client meta columns as Go.
3. Member validator (`validate_member_token.go`): token, session row, member status rules (`member_rules.go`), last-active throttle through the users `AuthMember` provider; bind it with `deps.guards.bind_member` in `Module::new`.
4. Consent: legal versions through a consumer trait adapted to `rb_mod_appconfig::LegalProvider` (`adapters/auth_appconfig.rs`), `acceptConsent` and the consent check other modules use.
5. Consumer traits `BanListChecker`, `SanctionAppeals` (moderation) and the subscriptions read as no-op adapters naming RB-7.6 / RB-7.8.
6. Expose the users-facing provider (`AccountsProvider`: start session, revoke all, consent, restore token) for RB-3.6 / RB-3.7.

Always: read the plan's *Design* and *Decisions*, `docs/rust-api-architecture.md` (*Port a Go module*) and the reference module `apps/rust-api/crates/modules/appconfig` first; run `pnpm generate` once so `apps/api/openapi.yaml` exists. Commit on the phase branch (`rust: <what>`, last line the phase id); `git merge plan/rb-3` (never rebase) before the final gate. No database, Docker or dev server. No real tests (ENG-441): each test you would write is a `#[ignore = "test ticket: <scenario>"]` stub next to the code and a line under *Tests needed* in Notes (unit / repo / http / job, file, scenario). Adapters (ENG-570, ENG-583): when the provider is on your base, write the real adapter in `crates/app/src/adapters/<consumer>_<provider>.rs`; otherwise a no-op that returns the neutral value with `// TODO(<provider phase id>)`; replace every `TODO(<this phase id>)` you find. A new library: widely used, never a pre-release, exact pin in `[workspace.dependencies]`, reason in Notes. Small additive edits outside *Files owned* (one `mod` line, one route line) go in Notes. `Cargo.lock` conflicts: take one side, run `cargo check`.

## Acceptance

- [ ] A token minted by the Go issuer validates in the Rust validator by reading the code paths (same keys, claims, session lookup); the six operations equal Go in `check:rust-contract`.

## Gates

- [ ] `pnpm gates:rust` (includes `pnpm --filter rust-api check:structure`).
- [ ] `pnpm check:rust-contract`: every operation of this phase is counted as served and equal to Go; none differs.
- [ ] `pnpm --filter rust-api check:enums` and `pnpm --filter rust-api check:schema-names`.
- [ ] Before done: merge `plan/rb-3` and run them again. Work left: `pnpm task status <id> blocked`, never done.

## Notes


## Log
