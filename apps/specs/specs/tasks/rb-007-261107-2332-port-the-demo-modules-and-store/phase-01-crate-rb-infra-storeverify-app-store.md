---
title: "RB-7.1 Crate rb_infra_storeverify: App Store and Google Play lookups, fake driver, contract suite"
id: RB-7.1
kind: phase
plan: RB-7
status: todo
area: rust
model: opus
brainstorm: no
priority: P1
owner:
branch:
blocked_by: [RB-3.12, RB-5.8]
specs: [ENG-587, SUB-6]
created: 2026-11-07
updated: 2026-11-07
order: 1
---

# RB-7.1 Crate rb_infra_storeverify: App Store and Google Play lookups, fake driver, contract suite

Plan: [RB-7](./plan)

## Goal

`crates/infra/storeverify` (`rb_infra_storeverify`) has the `StoreVerifier` trait as Go `component/storeverify`, the `appstore` and `googleplay` drivers behind features, a `fake` driver, the `contract` suite, and config with the Go env names; nothing uses it yet.

## Spec

ENG-587 (components), ENG-568 (outbound calls with bounds), ENG-597 (libraries); SUB-6..14.

## Files owned

- Create: `apps/rust-api/crates/infra/storeverify/**` (`pnpm gen rust:component storeverify appstore`, then `pnpm gen rust:component storeverify googleplay`, `… fake`)
- Modify: `apps/rust-api/Cargo.toml` (workspace member, generator)
- Modify: `apps/rust-api/crates/kernel/config/src/` (store env vars with the Go names)
- Modify: `apps/rust-api/.env.example` if it exists (same keys as `apps/api/.env.example`)

## Go to mirror

- `apps/api/component/storeverify/storeverify.go` (interface, types, errors)
- `apps/api/component/storeverify/appstore/{appstore,jws}.go`
- `apps/api/component/storeverify/googleplay/googleplay.go`
- `apps/api/.env.example` (`APP_STORE_*`, Google Play keys)
- `apps/api/internal/app` (driver selection)

## Operations, tables, jobs, events

- No operation, no table. Trait: `lookup(original_transaction_id, env) -> StoreTransaction` and the JWS decode used by the App Store webhook (as Go).

## Steps

1. Generator for the component and each driver; the trait and error enum mirror the Go types field by field.
2. App Store: ES256 JWT for the Server API (`jsonwebtoken`, pinned), JWS x5c chain verified to the Apple root (embedded PEM as Go), environment fallback (production → sandbox) as Go.
3. Google Play: service-account JWT → OAuth token (cached), `purchases.subscriptionsv2.get`; timeouts as Go.
4. `fake` driver returning configured transactions; the `contract` suite runs on `fake` by default (drivers with recorded payloads in tests B).

Always: read the plan's *Design* and *Decisions*, `docs/rust-api-architecture.md` (*Port a Go module*) and the reference module `apps/rust-api/crates/modules/appconfig` first; run `pnpm generate` once so `apps/api/openapi.yaml` exists. Commit on the phase branch (`rust: <what>`, last line the phase id); `git merge plan/rb-7` (never rebase) before the final gate. No database, Docker or dev server. No real tests (ENG-441): each test you would write is a `#[ignore = "test ticket: <scenario>"]` stub next to the code and a line under *Tests needed* in Notes (unit / repo / http / job, file, scenario). Adapters (ENG-570, ENG-583): when the provider is on your base, write the real adapter in `crates/app/src/adapters/<consumer>_<provider>.rs`; otherwise a no-op that returns the neutral value with `// TODO(<provider phase id>)`; replace every `TODO(<this phase id>)` you find. A new library: widely used, never a pre-release, exact pin in `[workspace.dependencies]`, reason in Notes. Small additive edits outside *Files owned* (one `mod` line, one route line) go in Notes. `Cargo.lock` conflicts: take one side, run `cargo check`.

## Acceptance

- [ ] The trait and types match Go (table in Notes); the crate builds with each feature alone and together.

## Gates

- [ ] `pnpm gates:rust` (includes `pnpm --filter rust-api check:structure`).
- [ ] `pnpm check:rust-contract`: every operation of this phase is counted as served and equal to Go; none differs.
- [ ] `pnpm --filter rust-api check:enums` and `pnpm --filter rust-api check:schema-names`.
- [ ] Before done: merge `plan/rb-7` and run them again. Work left: `pnpm task status <id> blocked`, never done.

## Notes


## Log
