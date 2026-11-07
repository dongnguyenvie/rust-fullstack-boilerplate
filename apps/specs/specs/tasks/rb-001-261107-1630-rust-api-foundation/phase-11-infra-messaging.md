---
title: "RB-1.11 infra mailer, sms, push"
id: RB-1.11
kind: phase
plan: RB-1
status: todo
area: rust
model: sonnet
brainstorm: no
priority: P0
owner:
branch:
blocked_by: [RB-1.4, RB-1.5]
specs: []
created: 2026-11-07
updated: 2026-11-07
order: 11
---

# RB-1.11 infra mailer, sms, push

Plan: [RB-1](./plan)

## Goal

`rb_infra_mailer`, `rb_infra_sms`, `rb_infra_push`: mailer trait with SMTP (lettre) and log drivers rendering the templates exported from `packages/email`; SMS with twilio, stub and email-sandbox drivers; push with FCM (reqwest, OAuth service account) and APNs (a2), chosen by config.

## Spec

Go `component/{mailer,sms,push}`; `packages/email` README (`export:go`); ENG-576 production refusals; RB-1.2 rules.

## Files owned

- Create/modify: `apps/rust-api/crates/infra/mailer/**`, `apps/rust-api/crates/infra/sms/**`, `apps/rust-api/crates/infra/push/**`; `packages/email/package.json` (add an `export:rust` target writing to `apps/rust-api/crates/infra/mailer/templates/gen`, gitignored) and the root `generate` script (append it).

## Steps

1. Template lookup by the same names as Go; a missing export fails like Go's `ErrNotGenerated`.
2. No network in gates: drivers build requests; nothing is sent.

Always: read the plan's *Design* and *Decisions* first, and cite the RB-1.2 rule IDs once merged (before that, cite `RB-1 Design`). Commit on `task/rb-1-11` as you go (`<area>: <what>`, last line the phase id), merge `origin/plan/rb-1` (never rebase) before the final gate. No database, no Docker, no dev server in this phase. No real tests (owner rule): each test you would write is a named skipped stub where the real test will live (Rust `#[test] #[ignore = "test ticket: <scenario>"] fn <name>() {}` in the crate's `#[cfg(test)] mod tests` or `tests/<file>.rs`; JS `test.todo`) and a line under *Tests needed* in Notes (unit / integration / http, file, scenario). A library you add must be widely used in production, never a pre-release; pin it exact in `apps/rust-api/Cargo.toml` `[workspace.dependencies]` and say why in Notes. Small additive edits outside *Files owned* that the change needs are allowed; list them in Notes. `Cargo.lock` conflicts: the coordinator takes one side and runs `cargo check`.

## Acceptance

- [ ] Each driver compiles behind its feature; `pnpm --filter @repo/email export:rust` writes the templates.

## Gates

- [ ] `pnpm gates:rust`, `pnpm gates:email`. Before done: merge `origin/plan/rb-1` and run them again. Work left: `pnpm task status RB-1.11 blocked`, never done.

## Notes

## Log
