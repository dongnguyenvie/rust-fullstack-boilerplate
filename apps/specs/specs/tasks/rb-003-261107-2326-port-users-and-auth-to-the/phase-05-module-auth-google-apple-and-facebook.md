---
title: "RB-3.5 Module auth: Google, Apple and Facebook sign-in, identity verifiers, Apple grants"
id: RB-3.5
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
specs: [ACC-13, ACC-170]
created: 2026-11-07
updated: "2026-11-07"
order: 5
---

# RB-3.5 Module auth: Google, Apple and Facebook sign-in, identity verifiers, Apple grants

Plan: [RB-3](./plan)

## Goal

`signInWithGoogle`, `signInWithApple`, `signInWithFacebook` are served; the idp verifiers (JWKS cache, issuer / audience / nonce checks, Facebook limited and classic tokens) and the Apple grant store / revoke match Go and are exposed to users for identity linking and deletion.

## Spec

ACC-13..17, ACC-170..178, ACC-20..23; ENG-568 (fetching provider URLs with bounds), ENG-597 (libraries).

## Files owned

- Create: `apps/rust-api/crates/modules/auth/src/app/idp/**` (jwks, verifier, apple_grant)
- Create: `apps/rust-api/crates/modules/auth/src/app/{sign_in_with_google,sign_in_with_apple,sign_in_with_facebook,apple_grants}.rs`
- Create: `apps/rust-api/crates/modules/auth/src/http/{sign_in_with_google,sign_in_with_apple,sign_in_with_facebook}.rs`
- Modify: `apps/rust-api/crates/kernel/config/src/` only if a Go env var for these providers is missing (same name)

## Go to mirror

- `apps/api/module/auth/idp/{jwks,verifier,apple_grant}.go`
- `apps/api/module/auth/biz/{verify_google,verify_apple,verify_facebook,identity_tokens,sign_in_with_google,sign_in_with_apple,store_apple_grant,revoke_apple_grant,apple_grants}.go`
- `apps/api/module/auth/storage/identities.go`
- `apps/api/module/auth/transport/http/{sign_in_with_google,sign_in_with_apple,sign_in_with_facebook}.go`
- `apps/api/.env.example` `GOOGLE_*`, `APPLE_*`, `FACEBOOK_*`

## Operations, tables, jobs, events

- Ops: `signInWithGoogle` POST /v1/auth/google, `signInWithApple` POST /v1/auth/apple, `signInWithFacebook` POST /v1/auth/facebook.
- Tables: `identities` (provider, subject, email, Apple refresh token encrypted with `deps.cipher` like Go).

## Steps

1. JWKS fetch with `reqwest` (already pinned) behind a cache with the Go TTL and timeouts; token verification with `jsonwebtoken` (pinned) — RS256 / ES256 as Go accepts.
2. Verifiers return `VerifiedIdentity` (`auth_port`) with the Go fields; Facebook limited-login (JWT) and classic (Graph debug_token) paths as Go.
3. Apple: client secret JWT, authorization-code exchange, encrypted refresh token stored on the identity, revoke call; exposed on `AccountsProvider` (`verify_google`, `verify_apple`, `verify_facebook`, `store_apple_grant`, `revoke_apple_grant`) for RB-3.6 / RB-3.7.
4. `pnpm gen rust:operation` for the three operations reusing the shared `sign_in.rs` of RB-3.4 if merged; if not, a local helper and a Notes line for the coordinator to dedupe at merge.

Always: read the plan's *Design* and *Decisions*, `docs/rust-api-architecture.md` (*Port a Go module*) and the reference module `apps/rust-api/crates/modules/appconfig` first; run `pnpm generate` once so `apps/api/openapi.yaml` exists. Commit on the phase branch (`rust: <what>`, last line the phase id); `git merge plan/rb-3` (never rebase) before the final gate. No database, Docker or dev server. No real tests (ENG-441): each test you would write is a `#[ignore = "test ticket: <scenario>"]` stub next to the code and a line under *Tests needed* in Notes (unit / repo / http / job, file, scenario). Adapters (ENG-570, ENG-583): when the provider is on your base, write the real adapter in `crates/app/src/adapters/<consumer>_<provider>.rs`; otherwise a no-op that returns the neutral value with `// TODO(<provider phase id>)`; replace every `TODO(<this phase id>)` you find. A new library: widely used, never a pre-release, exact pin in `[workspace.dependencies]`, reason in Notes. Small additive edits outside *Files owned* (one `mod` line, one route line) go in Notes. `Cargo.lock` conflicts: take one side, run `cargo check`.

## Acceptance

- [ ] The three operations equal Go in `check:rust-contract`; provider URLs, timeouts and cache TTLs equal Go (listed in Notes).

## Gates

- [ ] `pnpm gates:rust` (includes `pnpm --filter rust-api check:structure`).
- [ ] `pnpm check:rust-contract`: every operation of this phase is counted as served and equal to Go; none differs.
- [ ] `pnpm --filter rust-api check:enums` and `pnpm --filter rust-api check:schema-names`.
- [ ] Before done: merge `plan/rb-3` and run them again. Work left: `pnpm task status <id> blocked`, never done.

## Notes

- Shared one-line edits (RB-3.4 runs beside this phase): `mod` lines in `auth/src/{app,http}/mod.rs`, route lines, error variants in `auth/src/domain/errors.rs`; list them here, the coordinator merges both sides.


## Log
