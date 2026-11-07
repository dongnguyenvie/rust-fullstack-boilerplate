---
title: "RB-1.13 infra security, audit, observability"
id: RB-1.13
kind: phase
plan: RB-1
status: todo
area: rust
model: sonnet
brainstorm: no
priority: P0
owner:
branch:
blocked_by: [RB-1.4, RB-1.5, RB-1.6]
specs: []
created: 2026-11-07
updated: "2026-11-07"
order: 13
---

# RB-1.13 infra security, audit, observability

Plan: [RB-1](./plan)

## Goal

`rb_infra_security`, `rb_infra_audit`, `rb_infra_observability`: token provider (jsonwebtoken, same claims and lifetimes as Go), password/OTP hasher (argon2, same parameters), field crypto (aes-gcm, compatible with data the Go API encrypted: same key format and nonce layout), audit writer on `&mut Tx`, and observability (tracing-subscriber JSON/pretty by env, sentry + sentry-tower, PostHog client over reqwest).

## Spec

Go `component/{tokenprovider,hasher,crypto,audit,observability}`; RB-1.2 rules.

## Files owned

- Create/modify: `apps/rust-api/crates/infra/security/**`, `apps/rust-api/crates/infra/audit/**`, `apps/rust-api/crates/infra/observability/**`.

## Steps

1. Compatibility first: a token, hash or ciphertext made by Go must verify / decrypt in Rust (both APIs share one database during the port). Write how you checked it in Notes (read the Go code; tests come in RB-1.20).

Always: read the plan's *Design* and *Decisions* first, and cite the RB-1.2 rule IDs once merged (before that, cite `RB-1 Design`). Commit on `task/rb-1-13` as you go (`<area>: <what>`, last line the phase id), merge `origin/plan/rb-1` (never rebase) before the final gate. No database, no Docker, no dev server in this phase. No real tests (owner rule): each test you would write is a named skipped stub where the real test will live (Rust `#[test] #[ignore = "test ticket: <scenario>"] fn <name>() {}` in the crate's `#[cfg(test)] mod tests` or `tests/<file>.rs`; JS `test.todo`) and a line under *Tests needed* in Notes (unit / integration / http, file, scenario). A library you add must be widely used in production, never a pre-release; pin it exact in `apps/rust-api/Cargo.toml` `[workspace.dependencies]` and say why in Notes. Small additive edits outside *Files owned* that the change needs are allowed; list them in Notes. `Cargo.lock` conflicts: the coordinator takes one side and runs `cargo check`.

## Acceptance

- [ ] Each crate compiles; compatibility notes per primitive.

## Gates

- [ ] `pnpm gates:rust`. Before done: merge `origin/plan/rb-1` and run them again. Work left: `pnpm task status RB-1.13 blocked`, never done.

## Notes

- From RB-1.5: the throwaway JWT key pair and the sample-key production check of config need sha2/rsa (not pinned yet); add them here and wire the check into rb_kernel_config. (from RB-1.5)

## Log
