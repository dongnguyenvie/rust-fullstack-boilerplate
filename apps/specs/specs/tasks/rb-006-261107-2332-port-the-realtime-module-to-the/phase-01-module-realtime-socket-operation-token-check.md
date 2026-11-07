---
title: "RB-6.1 Module realtime: socket operation, token check, catalog, session-close listeners"
id: RB-6.1
kind: phase
plan: RB-6
status: todo
area: rust
model: sonnet
brainstorm: no
priority: P1
owner:
branch:
blocked_by: [RB-3.12]
specs: [ENG-36, ENG-590]
created: 2026-11-07
updated: 2026-11-07
order: 1
---

# RB-6.1 Module realtime: socket operation, token check, catalog, session-close listeners

Plan: [RB-6](./plan)

## Goal

`rb_mod_realtime` serves `realtime` GET /v1/realtime over `rb_infra_realtime` with the member token from `Sec-WebSocket-Protocol`, exposes the event catalog in `rb_mod_realtime_port`, and closes sockets on `auth.signedOut`, `auth.signedOutEverywhere`, `users.deleted`.

## Spec

ENG-36, ENG-590, ENG-589; ACC-30..

## Files owned

- Create: `apps/rust-api/crates/modules/realtime/**`, `apps/rust-api/crates/modules/realtime_port/**` (`pnpm gen rust:module realtime`; port crate by hand)
- Create: `apps/rust-api/crates/app/src/modules/realtime.rs`

## Go to mirror

- `apps/api/module/realtime/model/{constants,session}.go`
- `apps/api/module/realtime/biz/{catalog,close_sessions,token,deps}.go`
- `apps/api/module/realtime/listener.go`
- `apps/api/module/realtime/transport/http/{realtime,routes}.go`
- `apps/api/module/realtime/port/port.go`
- `apps/api/module/realtime/module.go`
- `apps/api/component/realtime` (hub semantics the Rust hub already mirrors)

## Operations, tables, jobs, events

- Ops: `realtime` GET /v1/realtime.
- Listeners: `auth.signedOut`, `auth.signedOutEverywhere`, `users.deleted` (lane as Go); `moderation.actionTaken` left as `// TODO(RB-7.6)`.
- Catalog: event names and payloads of `realtime/port` and `biz/catalog.go` in `realtime_port`.

## Steps

1. `pnpm gen rust:module realtime`; `pnpm gen rust:operation realtime realtime get /realtime`, then replace the handler with the upgrade (`axum::extract::ws`), the 101 response documented as Go.
2. Token from `Sec-WebSocket-Protocol` (the Go format: prefix and token), validated through `deps.guards` member validator; refusals as Go (close code or HTTP status before upgrade).
3. Register the socket in `rb_infra_realtime` by member and session; heartbeats and limits as Go (already in the hub: only wire).
4. Listeners at the `// gen:jobs` marker; idempotent; `close_sessions` by session or member.

Always: read the plan's *Design* and *Decisions*, `docs/rust-api-architecture.md` (*Port a Go module*) and the reference module `apps/rust-api/crates/modules/appconfig` first; run `pnpm generate` once so `apps/api/openapi.yaml` exists. Commit on the phase branch (`rust: <what>`, last line the phase id); `git merge plan/rb-6` (never rebase) before the final gate. No database, Docker or dev server. No real tests (ENG-441): each test you would write is a `#[ignore = "test ticket: <scenario>"]` stub next to the code and a line under *Tests needed* in Notes (unit / repo / http / job, file, scenario). Adapters (ENG-570, ENG-583): when the provider is on your base, write the real adapter in `crates/app/src/adapters/<consumer>_<provider>.rs`; otherwise a no-op that returns the neutral value with `// TODO(<provider phase id>)`; replace every `TODO(<this phase id>)` you find. A new library: widely used, never a pre-release, exact pin in `[workspace.dependencies]`, reason in Notes. Small additive edits outside *Files owned* (one `mod` line, one route line) go in Notes. `Cargo.lock` conflicts: take one side, run `cargo check`.

## Acceptance

- [ ] `realtime` equals Go in `check:rust-contract`; subprotocol format and close codes listed in Notes next to Go.

## Gates

- [ ] `pnpm gates:rust` (includes `pnpm --filter rust-api check:structure`).
- [ ] `pnpm check:rust-contract`: every operation of this phase is counted as served and equal to Go; none differs.
- [ ] `pnpm --filter rust-api check:enums` and `pnpm --filter rust-api check:schema-names`.
- [ ] Before done: merge `plan/rb-6` and run them again. Work left: `pnpm task status <id> blocked`, never done.

## Notes


## Log
