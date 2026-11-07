---
title: "RB-1.12 infra storage and imageproc: opendal S3 presign, image"
id: RB-1.12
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
order: 12
---

# RB-1.12 infra storage and imageproc: opendal S3 presign, image

Plan: [RB-1](./plan)

## Goal

`rb_infra_storage` and `rb_infra_imageproc`: upload provider trait (presigned PUT/GET, head, delete, copy) on S3-compatible storage (MinIO in dev) and the image processing the Go API does (decode, orient, resize, re-encode, strip metadata).

## Spec

Go `component/{uploadprovider,imageproc}`; RB-1.2 rules.

## Files owned

- Create/modify: `apps/rust-api/crates/infra/storage/**`, `apps/rust-api/crates/infra/imageproc/**`.

## Steps

1. Pick opendal or aws-sdk-s3 by presign support and adoption; write the reason in Notes.
2. Same key layout, expiry and content-type rules as Go.

Always: read the plan's *Design* and *Decisions* first, and cite the RB-1.2 rule IDs once merged (before that, cite `RB-1 Design`). Commit on `task/rb-1-12` as you go (`<area>: <what>`, last line the phase id), merge `origin/plan/rb-1` (never rebase) before the final gate. No database, no Docker, no dev server in this phase. No real tests (owner rule): each test you would write is a named skipped stub where the real test will live (Rust `#[test] #[ignore = "test ticket: <scenario>"] fn <name>() {}` in the crate's `#[cfg(test)] mod tests` or `tests/<file>.rs`; JS `test.todo`) and a line under *Tests needed* in Notes (unit / integration / http, file, scenario). A library you add must be widely used in production, never a pre-release; pin it exact in `apps/rust-api/Cargo.toml` `[workspace.dependencies]` and say why in Notes. Small additive edits outside *Files owned* that the change needs are allowed; list them in Notes. `Cargo.lock` conflicts: the coordinator takes one side and runs `cargo check`.

## Acceptance

- [ ] Presign API matches what `module/files` needs (read its biz).

## Gates

- [ ] `pnpm gates:rust`. Before done: merge `origin/plan/rb-1` and run them again. Work left: `pnpm task status RB-1.12 blocked`, never done.

## Notes

## Log
