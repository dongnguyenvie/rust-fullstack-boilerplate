---
title: "RB-5.2 Module support: member requests, screenshots, staff queue, support mail"
id: RB-5.2
kind: phase
plan: RB-5
status: todo
area: rust
model: sonnet
brainstorm: no
priority: P1
owner:
branch:
blocked_by: [RB-5.1]
specs: [APP-15]
created: 2026-11-07
updated: "2026-11-07"
order: 2
---

# RB-5.2 Module support: member requests, screenshots, staff queue, support mail

Plan: [RB-5](./plan)

## Goal

`rb_mod_support` serves the three `support` and three `admin-support` operations with the Go rules; screenshots go through the files provider; `support.mail` sends the Go mails.

## Spec

APP-15..20; ADM-4..7 (staff RBAC); ENG-567.

## Files owned

- Create: `apps/rust-api/crates/modules/support/**` (`pnpm gen rust:module support`)
- Create: `apps/rust-api/crates/app/src/modules/support.rs`
- Create: `apps/rust-api/crates/app/src/adapters/support_files.rs`, `apps/rust-api/crates/app/src/adapters/support_users.rs`, `apps/rust-api/crates/app/src/adapters/support_admin.rs` (audit: real when RB-4.2 is on the base, else no-op TODO(RB-4.2))

## Go to mirror

- `apps/api/module/support/model/{constants,errors,jobs,support_request}.go`
- `apps/api/module/support/biz/{submit_request,create_screenshot_upload,confirm_screenshot_upload,list_requests,get_request,close_request,mails,reader,deps}.go`
- `apps/api/module/support/storage/{store,support_requests}.go`
- `apps/api/module/support/transport/http/*.go`
- `apps/api/module/support/module.go`

## Operations, tables, jobs, events

- Ops: `submitSupportRequest` POST /v1/support-requests, `createSupportScreenshotUpload` POST /v1/support-requests/screenshots, `confirmSupportScreenshotUpload` POST /v1/support-requests/screenshots/{id}/confirm, `adminSupportRequests` GET /v1/admin/support-requests, `adminSupportRequest` GET /v1/admin/support-requests/{id}, `adminCloseSupportRequest` POST /v1/admin/support-requests/{id}/close.
- Tables: `support_requests`.
- Jobs: `support.mail`.

## Steps

1. `pnpm gen rust:module support`; `pnpm gen rust:operation support …` ×6 (admin ones with tag `admin-support` and `AdminAuth`); `pnpm gen rust:job support mail`.
2. Member reads through the users `support_reads` provider (RB-3.9); screenshots through `FilesProvider`.
3. Mails (team notification, member confirmation) with the Go template ids.

Always: read the plan's *Design* and *Decisions*, `docs/rust-api-architecture.md` (*Port a Go module*) and the reference module `apps/rust-api/crates/modules/appconfig` first; run `pnpm generate` once so `apps/api/openapi.yaml` exists. Commit on the phase branch (`rust: <what>`, last line the phase id); `git merge plan/rb-5` (never rebase) before the final gate. No database, Docker or dev server. No real tests (ENG-441): each test you would write is a `#[ignore = "test ticket: <scenario>"]` stub next to the code and a line under *Tests needed* in Notes (unit / repo / http / job, file, scenario). Adapters (ENG-570, ENG-583): when the provider is on your base, write the real adapter in `crates/app/src/adapters/<consumer>_<provider>.rs`; otherwise a no-op that returns the neutral value with `// TODO(<provider phase id>)`; replace every `TODO(<this phase id>)` you find. A new library: widely used, never a pre-release, exact pin in `[workspace.dependencies]`, reason in Notes. Small additive edits outside *Files owned* (one `mod` line, one route line) go in Notes. `Cargo.lock` conflicts: take one side, run `cargo check`.

## Acceptance

- [ ] The six operations equal Go in `check:rust-contract`.

## Gates

- [ ] `pnpm gates:rust` (includes `pnpm --filter rust-api check:structure`).
- [ ] `pnpm check:rust-contract`: every operation of this phase is counted as served and equal to Go; none differs.
- [ ] `pnpm --filter rust-api check:enums` and `pnpm --filter rust-api check:schema-names`.
- [ ] Before done: merge `plan/rb-5` and run them again. Work left: `pnpm task status <id> blocked`, never done.

## Notes


## Log
