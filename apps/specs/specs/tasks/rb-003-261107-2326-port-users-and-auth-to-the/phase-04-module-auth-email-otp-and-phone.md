---
title: "RB-3.4 Module auth: email OTP and phone OTP sign-in"
id: RB-3.4
kind: phase
plan: RB-3
status: todo
area: rust
model: opus
brainstorm: no
priority: P1
owner:
branch:
blocked_by: [RB-3.3]
specs: [ACC-1, ACC-150]
created: 2026-11-07
updated: "2026-11-07"
order: 4
---

# RB-3.4 Module auth: email OTP and phone OTP sign-in

Plan: [RB-3](./plan)

## Goal

`requestEmailOtp`, `verifyEmailOtp`, `phoneCountries`, `requestPhoneOtp`, `verifyPhoneOtp` are served with the Go OTP rules (code hash, attempts, expiry, rate limits, sign-up on first verify, ban-list check), mail through `deps.mail` and SMS through `deps.sms`, and the OTP provider methods users needs for contact change.

## Spec

ACC-1..11 (email OTP), ACC-70..74 (ban list on sign-in), ACC-150..160 (phone sign-in); ENG-568 if a URL is fetched; ENG-587.

## Files owned

- Create: `apps/rust-api/crates/modules/auth/src/app/{otp,sign_in,request_email_otp,verify_email_otp,phone_countries,request_phone_otp,verify_phone_otp,send_phone_changed_notice}.rs`
- Create: `apps/rust-api/crates/modules/auth/src/http/{request_email_otp,verify_email_otp,phone_countries,request_phone_otp,verify_phone_otp}.rs`

## Go to mirror

- `apps/api/module/auth/biz/{otp,request_email_otp,verify_email_otp,request_phone_otp,verify_phone_otp,phone_countries,sign_in,send_phone_changed_notice}.go`
- `apps/api/module/auth/transport/http/{request_email_otp,verify_email_otp,phone_countries,request_phone_otp,verify_phone_otp}.go`
- `apps/api/component/ratelimit` keys used by OTP
- mail templates the OTP sends (`packages/email`, exported for Rust by `pnpm --filter @repo/email export:rust`)

## Operations, tables, jobs, events

- Ops: `requestEmailOtp` POST /v1/auth/email-otp, `verifyEmailOtp` POST /v1/auth/email-otp/verify, `phoneCountries` GET /v1/auth/phone-countries, `requestPhoneOtp` POST /v1/auth/phone-otp, `verifyPhoneOtp` POST /v1/auth/phone-otp/verify.
- Tables: OTP challenge storage as Go (cache or table: read `otp.go`), `identities`, `sessions`; sign-up creates the `users` row through the `AuthMember` provider and publishes `auth.signedUp`.

## Steps

1. Read `otp.go` and `sign_in.go`: challenge id, code length, hashing (`deps.hasher`, Go parameters), attempts, TTL, resend rules, ratelimit keys and windows; port them one-to-one.
2. `pnpm gen rust:operation auth <op> …` for the five operations; use cases one per file; shared `sign_in.rs` (find-or-create member, ban list, appeal offer, start session).
3. Phone parsing and the country list as Go (same data source; a crate only if Go uses a library, e.g. libphonenumber → the widely used Rust port, pinned, reason in Notes).
4. Expose `request_email_otp`, `verify_email_otp`, `request_phone_otp`, `verify_phone_otp`, `send_phone_changed_notice` on the `AccountsProvider` for RB-3.6.

Always: read the plan's *Design* and *Decisions*, `docs/rust-api-architecture.md` (*Port a Go module*) and the reference module `apps/rust-api/crates/modules/appconfig` first; run `pnpm generate` once so `apps/api/openapi.yaml` exists. Commit on the phase branch (`rust: <what>`, last line the phase id); `git merge plan/rb-3` (never rebase) before the final gate. No database, Docker or dev server. No real tests (ENG-441): each test you would write is a `#[ignore = "test ticket: <scenario>"]` stub next to the code and a line under *Tests needed* in Notes (unit / repo / http / job, file, scenario). Adapters (ENG-570, ENG-583): when the provider is on your base, write the real adapter in `crates/app/src/adapters/<consumer>_<provider>.rs`; otherwise a no-op that returns the neutral value with `// TODO(<provider phase id>)`; replace every `TODO(<this phase id>)` you find. A new library: widely used, never a pre-release, exact pin in `[workspace.dependencies]`, reason in Notes. Small additive edits outside *Files owned* (one `mod` line, one route line) go in Notes. `Cargo.lock` conflicts: take one side, run `cargo check`.

## Acceptance

- [ ] The five operations equal Go in `check:rust-contract`; ratelimit keys and mail template ids equal the Go ones (listed in Notes).

## Gates

- [ ] `pnpm gates:rust` (includes `pnpm --filter rust-api check:structure`).
- [ ] `pnpm check:rust-contract`: every operation of this phase is counted as served and equal to Go; none differs.
- [ ] `pnpm --filter rust-api check:enums` and `pnpm --filter rust-api check:schema-names`.
- [ ] Before done: merge `plan/rb-3` and run them again. Work left: `pnpm task status <id> blocked`, never done.

## Notes

- Shared one-line edits (RB-3.5 runs beside this phase): `mod` lines in `auth/src/{app,http}/mod.rs`, route lines, error variants in `auth/src/domain/errors.rs`; list them here, the coordinator merges both sides.


## Log
