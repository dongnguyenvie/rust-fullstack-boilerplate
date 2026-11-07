---
title: "RB-1.7 kernel/http and bins/api: router, middleware, health, shutdown, OpenAPI"
id: RB-1.7
kind: phase
plan: RB-1
status: todo
area: rust
model: opus
brainstorm: no
priority: P0
owner:
branch:
blocked_by: [RB-1.4, RB-1.5]
specs: []
created: 2026-11-07
updated: 2026-11-07
order: 7
---

# RB-1.7 kernel/http and bins/api: router, middleware, health, shutdown, OpenAPI

Plan: [RB-1](./plan)

## Goal

`rb_kernel_http` and `rb_bin_api` serve HTTP: axum router with the middleware stack (request id, request context, access log via tracing, CORS from config, request timeout, catch-panic → 500 problem, body limit), `AppError` → `application/problem+json`, JSON extractor whose rejection is a 422 `INVALID_REQUEST` problem with fields, `/healthz` and `/readyz` (DB ping, 503 while shutting down), graceful shutdown in the ENG-575 steps, and the utoipa OpenAPI document assembled from module routers; `rb_bin_cli openapi` prints it as YAML with no DB and no network.

## Spec

Go `middleware/*`, `internal/app/{http.go,app.go}`, `common/httpx`, `common/reqctx`; ENG-51, ENG-58..66, ENG-573, ENG-575; RB-1.2 rules.

## Files owned

- Create/modify: `apps/rust-api/crates/kernel/http/**`, `apps/rust-api/crates/bins/api/**`, `apps/rust-api/crates/bins/cli/**` (openapi subcommand only), `apps/rust-api/package.json` (`openapi` script), `apps/rust-api/.gitignore` (`openapi.yaml`).

## Steps

1. Same header names, CORS and timeout defaults, and problem body as Go (compare with a Go handler test).
2. OpenAPI: utoipa-axum `OpenApiRouter`; info title and servers like Go; components for the problem schema.
3. Auth guards are not here (auth module plan); leave an extractor trait `CurrentMember`/`CurrentAdmin` stub only if the design needs the slot, documented.
4. `bins/api` boots with an empty module list until RB-1.15.

Always: read the plan's *Design* and *Decisions* first, and cite the RB-1.2 rule IDs once merged (before that, cite `RB-1 Design`). Commit on `task/rb-1-7` as you go (`<area>: <what>`, last line the phase id), merge `origin/plan/rb-1` (never rebase) before the final gate. No database, no Docker, no dev server in this phase. No real tests (owner rule): each test you would write is a named skipped stub where the real test will live (Rust `#[test] #[ignore = "test ticket: <scenario>"] fn <name>() {}` in the crate's `#[cfg(test)] mod tests` or `tests/<file>.rs`; JS `test.todo`) and a line under *Tests needed* in Notes (unit / integration / http, file, scenario). A library you add must be widely used in production, never a pre-release; pin it exact in `apps/rust-api/Cargo.toml` `[workspace.dependencies]` and say why in Notes. Small additive edits outside *Files owned* that the change needs are allowed; list them in Notes. `Cargo.lock` conflicts: the coordinator takes one side and runs `cargo check`.

## Acceptance

- [ ] `cargo run -p rb_bin_cli -- openapi` prints a valid document; `pnpm --filter rust-api openapi` writes `openapi.yaml`.

## Gates

- [ ] `pnpm gates:rust`. Before done: merge `origin/plan/rb-1` and run them again. Work left: `pnpm task status RB-1.7 blocked`, never done.

## Notes

## Log
