---
title: "BP-2.5 rust-api: app-config read endpoint, contract check, gates wired"
id: BP-2.5
kind: phase
plan: BP-2
status: todo
area: rust
model: sonnet
brainstorm: no
priority: P1
owner:
branch:
blocked_by: [BP-2.3]
specs: []
created: 2026-11-07
updated: 2026-11-07
order: 5
---

# BP-2.5 rust-api: app-config read endpoint, contract check, gates wired

Plan: [BP-2](./plan)

## Goal

rust-api serves `GET /v1/app/status` (`appStatus`) and `GET /v1/legal-documents` (`legalDocumentVersions`) from the go-api tables with the go-api response shapes, writes its own OpenAPI (`pnpm --filter rust-api openapi`), and `pnpm check:rust-contract` proves every rust-api operation matches the go-api contract.

## Spec

BP-2.2 contract-conformance and gate rules; ENG-51, ENG-58..66.

## Files owned

- Create: `apps/rust-api/src/routes/{app_status.rs,legal_documents.rs}`, `apps/rust-api/src/bin/openapi.rs` (or an `openapi` subcommand), `scripts/check-rust-contract.mjs`.
- Modify: `apps/rust-api/src/routes/mod.rs`, `apps/rust-api/package.json` (`openapi` script), `apps/rust-api/.gitignore` (`openapi.yaml` generated), root `package.json` (`check:rust-contract` inside `typecheck:all` after `pnpm generate`; `generate` runs `pnpm --filter rust-api openapi`), `scripts/check-generated.mjs` if it lists generated files.

## Steps

1. Read the go-api handlers and models of `module/appconfig` (`biz/app_status.go`, `biz/legal_versions.go`, `transport/http`, `storage`) and the generated `apps/go-api/openapi.yaml` for the exact paths (`/v1/...` prefix), query params, response schemas and error codes. Implement the same in Rust with sqlx runtime queries; no business logic beyond what go-api does for these two reads.
2. utoipa annotations with the same `operationId`, tag and schema names; the `openapi` bin prints YAML.
3. `scripts/check-rust-contract.mjs` (Node built-ins; a tiny YAML reader is not allowed: emit JSON from the Rust bin and read go-api's `openapi.json` if go-api writes one, else add `--format json` to the rust bin and convert go-api YAML with the `yaml` package already in the lockfile if any; say which in Notes): for each rust operation, the go-api contract has the same method + path + `operationId`, and each 2xx response schema has the same required properties and types (shallow, `$ref` resolved one level). Exit 1 with a diff list.
4. Gates (no DB needed; do not start Postgres).

Always: commit on `task/bp-2-5` as you go (`<area>: <what>`, last line the phase id), merge `origin/plan/bp-2` (never rebase) before the final gate. No real tests (owner rule): a test you would write becomes a named skipped stub next to the code (Rust `#[test] #[ignore = "test ticket: <scenario>"]`, JS `it.todo("<scenario>")` / `test.todo`) and a line under *Tests needed* in Notes. Small additive edits outside *Files owned* that the change needs (a doc line naming a path, an ls-lint entry) are allowed: do them and list them in Notes.

## Acceptance

- [ ] `pnpm check:rust-contract` passes, and fails when a field is renamed in Rust (try it, revert).
- [ ] `pnpm typecheck:all` green.

## Gates

- [ ] `pnpm gates:rust`, `pnpm check:rust-contract`, `pnpm typecheck:all`, `pnpm format:check`. Before done: merge `origin/plan/bp-2` and run them again. Work left: `pnpm task status BP-2.5 blocked`, never done.

## Notes

## Log
