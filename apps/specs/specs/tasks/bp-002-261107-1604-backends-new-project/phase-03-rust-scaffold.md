---
title: "BP-2.3 rust-api scaffold: axum, config, healthz, problem errors"
id: BP-2.3
kind: phase
plan: BP-2
status: todo
area: rust
model: sonnet
brainstorm: no
priority: P1
owner:
branch:
blocked_by: [BP-2.1]
specs: []
created: 2026-11-07
updated: 2026-11-07
order: 3
---

# BP-2.3 rust-api scaffold: axum, config, healthz, problem errors

Plan: [BP-2](./plan)

## Goal

`apps/rust-api` is a Rust crate that builds, lints and serves `GET /healthz` and `GET /readyz` with problem+json errors, config from env, tracing, graceful shutdown; it runs under pnpm/turbo and has root gates `check:rust` / `gates:rust`.

## Spec

Plan *Design* (rust-api stack); the BP-2.2 rules once merged (cite them; if not merged yet, cite `BP-2 Design` and leave a `TODO(BP-2.7)` for the ID).

## Files owned

- Create: `apps/rust-api/{Cargo.toml,Cargo.lock,rust-toolchain.toml,package.json,README.md,.env.example,Dockerfile,.gitignore}`, `apps/rust-api/src/{main.rs,config.rs,error.rs,state.rs,routes/mod.rs,routes/health.rs}`.
- Modify: root `package.json` (add `check:rust`, `gates:rust`, and `check:rust` inside `typecheck:all`), `.ls-lint.yml` (`apps/rust-api`: `.dir` snake_case, `.rs` snake_case), `pnpm-lock.yaml` (importer only), `.prettierignore` / `.dockerignore` if `target/` needs it.

## Steps

1. Install Rust stable with rustup if missing (user-level; `rustup show` reads `rust-toolchain.toml`). Exact dependency versions in `Cargo.toml` (`=x.y.z`, ENG-534 spirit): axum, tokio (rt-multi-thread, macros, signal), serde, serde_json, tracing, tracing-subscriber, tower-http (trace, cors), sqlx (postgres, runtime-tokio, no `macros` offline mode needed), utoipa (+ axum integration), thiserror. Commit `Cargo.lock`.
2. `config.rs`: `PORT` (default 7002), `DATABASE_URL` (same as go-api `.env.example`), `APP_ENV`; fail fast on invalid values.
3. `error.rs`: one `AppError` → `application/problem+json` `{type,title,status,detail,code}` with the same `code` strings go-api uses for not found / internal (read `apps/go-api/common/apperror`).
4. `state.rs`: `PgPool` created lazily (`connect_lazy`) so `/healthz` works without a DB; `/readyz` pings it (503 when down), matching go-api semantics (ENG-575).
5. `package.json` scripts per plan *Design*; `README.md` with run steps; `Dockerfile` multi-stage (rust slim → distroless/cc).
6. Gates. Do not start Docker or a DB; `cargo run` briefly for `/healthz` only if the machine has room, else skip and say so.

Always: commit on `task/bp-2-3` as you go (`<area>: <what>`, last line the phase id), merge `origin/plan/bp-2` (never rebase) before the final gate. No real tests (owner rule): a test you would write becomes a named skipped stub next to the code (Rust `#[test] #[ignore = "test ticket: <scenario>"]`, JS `it.todo("<scenario>")` / `test.todo`) and a line under *Tests needed* in Notes. Small additive edits outside *Files owned* that the change needs (a doc line naming a path, an ls-lint entry) are allowed: do them and list them in Notes.

## Acceptance

- [ ] `pnpm --filter rust-api typecheck`, `lint`, `format:check` pass.
- [ ] `pnpm check:rust` runs all three from the root.

## Gates

- [ ] `pnpm gates:rust`, `pnpm lint:names`, `pnpm format:check`, `pnpm check:lockfile`. Before done: merge `origin/plan/bp-2` and run them again. Work left: `pnpm task status BP-2.3 blocked`, never done.

## Notes

## Log
