---
title: "RB-2.1 Clients on the Rust contract: Orval inputs and API checks"
id: RB-2.1
kind: phase
plan: RB-2
status: todo
area: infra
model: sonnet
brainstorm: no
priority: P1
owner:
branch:
blocked_by: [RB-1.20, RB-3.12, RB-4.8, RB-5.8, RB-6.2]
specs: []
created: 2026-11-07
updated: "2026-11-08"
order: 1
---

# RB-2.1 Clients on the Rust contract: Orval inputs and API checks

Plan: [RB-2](./plan)

## Goal

The clients read the Rust contract: Orval in `apps/web` (member + admin outputs) and `apps/mobile` reads `apps/rust-api/openapi.yaml`; `pnpm generate` writes it with `pnpm --filter rust-api openapi` instead of `pnpm --filter api openapi`; `check:api:web` / `check:api:mobile` and `check:generated` use it; `check:rust-contract` (the Go comparison, ENG-592) is retired and replaced by the Rust-only contract checks. Go still exists (deleted in RB-2.3) but nothing client-side reads it.

## Spec

ENG-23, ENG-131 (Orval inputs), ENG-545 (generated files), ENG-572 (the contract file), ENG-592 (conformance during the port: withdrawn here, the stub written in RB-2.4), ENG-230.

## Files owned

- Modify: `apps/web/orval.config.ts` (`const INPUT = '../rust-api/openapi.yaml'`, header comment), `apps/mobile/orval.config.ts` (`input.target: '../rust-api/openapi.yaml'`, header comment)
- Modify: root `package.json` scripts `generate` (drop `pnpm --filter api openapi`, keep `pnpm --filter rust-api openapi`), `typecheck:all` (drop `check:rust-contract`; keep `check:rust`)
- Modify: `scripts/check-web-api.mjs`, the mobile `check:api` script it or `apps/mobile/package.json` names, `scripts/check-generated.mjs` (expected generated paths)
- Modify: `apps/rust-api/tools/check_contract/check-contract.mjs` and `apps/rust-api/tools/checks.test.mjs` (drop the Go comparison; keep the schema-name collision report as `check:schema-names` or fold it in), `apps/rust-api/package.json` (`check:contract` removed or renamed), root `check:rust-contract` removed
- Modify: `apps/rust-api/crates/app/tests/go_parity.rs` → deleted (the Go API goes in RB-2.3; parity is proven by RB-3..RB-7)
- Modify: `scripts/gen/targets/{web,mobile}.mjs` (`mobile:hook --operation` and any reader of `apps/api/openapi.yaml`)
- Modify: `.prettierignore`, `.gitignore` (drop `apps/api/openapi.yaml` lines only if nothing else needs them before RB-2.3; else leave to RB-2.3)

## Steps

1. `git grep -nE "api/openapi.yaml|filter api openapi|check:rust-contract|check:contract" -- ':!apps/specs/specs/tasks' ':!apps/api'`: every hit is in *Files owned* or listed in Notes.
2. Switch both Orval inputs; run `pnpm generate`, then `pnpm --filter web check-types`, `pnpm check:api:web`, `pnpm --filter mobile typecheck`, `pnpm check:api:mobile`: a type error means a Rust schema differs from Go after all — open `pnpm task fix RB-2.1 …` against the owning port plan's module instead of editing the client.
3. Rewrite `generate` so it no longer builds Go: `build:packages`, `@repo/email export:rust` (drop `export:go` from `generate` only; the script stays until RB-2.3), `pnpm --filter rust-api openapi`, both `api:generate`.
4. Retire the Go comparison: delete `go_parity.rs`, remove `check:rust-contract` from root `package.json` / `typecheck:all` / `gates:rust` callers and from `tasks.config.json` fast checks if listed; keep the schema-name uniqueness check (ENG-592 second half) under `pnpm --filter rust-api check:schema-names`.
5. Note in Notes every doc line that still says `apps/api/openapi.yaml` (RB-2.4 rewrites them).

Always: this plan runs after every port plan (RB-1, RB-3..RB-7) is done; re-read the repo first (`git grep` the paths named here: a port phase may have moved one) and fix this body with `pnpm task decide RB-2 "…"` when a path changed. Work in the phase worktree on `task/rb-2-<n>`, commit `<area>: <what>` with the phase id as the last line, `git merge plan/rb-2` (never rebase) before the final gate. No tests in implementation phases (ENG-441): a test that would be needed is a line under *Tests needed* in Notes.

## Acceptance

- [ ] `git grep -n "api/openapi.yaml" -- apps/web apps/mobile scripts package.json` prints only `rust-api/openapi.yaml` hits.
- [ ] `pnpm generate` succeeds without a Go toolchain on PATH (`PATH` without `go`, checked once by hand).
- [ ] Web and mobile type-check against the Rust contract with no client edit beyond the two Orval inputs (else fix phases opened).

## Gates

- [ ] `pnpm typecheck:all`; `pnpm --filter web check-types`, `pnpm check:api:web`, `pnpm --filter mobile typecheck`, `pnpm check:api:mobile`; `pnpm gates:rust`; `pnpm check:generated`.
- [ ] `pnpm format` then `pnpm format:check`; `pnpm check:docs`; `pnpm lint:spec` (0 duplicates).
- [ ] Before done: merge `plan/rb-2` and run them again. Work left: `pnpm task status <id> blocked`, never done.

## Notes

## Log

- 2026-11-07 todo → blocked: waits for RB-1 and the module-port plans
- 2026-11-08 blocked → todo
