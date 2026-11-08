---
title: "RB-4.5 Module appconfig: admin operations (app settings, legal documents)"
id: RB-4.5
kind: phase
plan: RB-4
status: in-progress
area: rust
model: sonnet
brainstorm: no
priority: P1
owner: Nolan
branch: task/rb-4-5
blocked_by: [RB-4.2]
specs: [APP-8, APP-21]
created: 2026-11-07
updated: "2026-11-08"
order: 5
started: "2026-11-08"
started_at: "2026-11-08T06:34:22.249Z"
---

# RB-4.5 Module appconfig: admin operations (app settings, legal documents)

Plan: [RB-4](./plan)

## Goal

`rb_mod_appconfig` serves `adminAppConfig`, `adminUpdateAppConfig`, `adminPublishLegalDocument`, `adminLegalDocument` behind `AdminAuth` with the Go RBAC and audit rows; the member side and `LegalProvider` see the new values.

## Spec

APP-8..14 (legal), APP-21..30 (maintenance, settings); ADM-15..22.

## Files owned

- Create: `apps/rust-api/crates/modules/appconfig/src/app/{admin_app_config,update_app_config,publish_legal_document,admin_legal_document}.rs`
- Create: `apps/rust-api/crates/modules/appconfig/src/http/{admin_app_config,admin_update_app_config,admin_publish_legal_document,admin_legal_document}.rs`
- Create: `apps/rust-api/crates/app/src/adapters/appconfig_admin.rs` (audit provider of RB-4.2)
- Modify: `apps/rust-api/crates/modules/appconfig/src/{app/mod.rs,http/mod.rs,infra/*.rs}`, `apps/rust-api/crates/app/src/modules/appconfig.rs`

## Go to mirror

- `apps/api/module/appconfig/biz/{update_app_config,publish_legal,legal_document,audit,maintenance,deps}.go`
- `apps/api/module/appconfig/transport/http/{admin_app_config,admin_update_app_config,admin_publish_legal_document,admin_legal_document,patch,schemas,routes}.go`
- `apps/api/module/appconfig/storage/*`

## Operations, tables, jobs, events

- Ops: `adminAppConfig` GET /v1/admin/app-config, `adminUpdateAppConfig` PATCH /v1/admin/app-config, `adminPublishLegalDocument` POST /v1/admin/legal-documents, `adminLegalDocument` GET /v1/admin/legal-documents/{type}.
- Tables: `app_configs`, `legal_documents`.

## Steps

1. `pnpm gen rust:operation appconfig <op> …` ×4 (tag `admin-appconfig`: set the tag as Go in `#[utoipa::path]`).
2. Cache invalidation of the public config as Go (the member `appConfig` reads the new value at once).
3. Audit actions through the consumer trait adapted to the RB-4.2 `AuditProvider`.

Always: read the plan's *Design* and *Decisions*, `docs/rust-api-architecture.md` (*Port a Go module*) and the reference module `apps/rust-api/crates/modules/appconfig` first; run `pnpm generate` once so `apps/api/openapi.yaml` exists. Commit on the phase branch (`rust: <what>`, last line the phase id); `git merge plan/rb-4` (never rebase) before the final gate. No database, Docker or dev server. No real tests (ENG-441): each test you would write is a `#[ignore = "test ticket: <scenario>"]` stub next to the code and a line under *Tests needed* in Notes (unit / repo / http / job, file, scenario). Adapters (ENG-570, ENG-583): when the provider is on your base, write the real adapter in `crates/app/src/adapters/<consumer>_<provider>.rs`; otherwise a no-op that returns the neutral value with `// TODO(<provider phase id>)`; replace every `TODO(<this phase id>)` you find. A new library: widely used, never a pre-release, exact pin in `[workspace.dependencies]`, reason in Notes. Small additive edits outside *Files owned* (one `mod` line, one route line) go in Notes. `Cargo.lock` conflicts: take one side, run `cargo check`.

## Acceptance

- [ ] The four operations equal Go in `check:rust-contract`.

## Gates

- [ ] `pnpm gates:rust` (includes `pnpm --filter rust-api check:structure`).
- [ ] `pnpm check:rust-contract`: every operation of this phase is counted as served and equal to Go; none differs.
- [ ] `pnpm --filter rust-api check:enums` and `pnpm --filter rust-api check:schema-names`.
- [ ] Before done: merge `plan/rb-4` and run them again. Work left: `pnpm task status <id> blocked`, never done.

## Notes


## Log

- 2026-11-08 todo → in-progress (Nolan)
