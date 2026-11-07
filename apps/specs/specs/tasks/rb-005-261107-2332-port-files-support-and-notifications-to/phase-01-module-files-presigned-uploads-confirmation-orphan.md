---
title: "RB-5.1 Module files: presigned uploads, confirmation, orphan cleanup, files provider"
id: RB-5.1
kind: phase
plan: RB-5
status: todo
area: rust
model: sonnet
brainstorm: no
priority: P1
owner:
branch:
blocked_by: [RB-3.12]
specs: [ENG-342]
created: 2026-11-07
updated: 2026-11-07
order: 1
---

# RB-5.1 Module files: presigned uploads, confirmation, orphan cleanup, files provider

Plan: [RB-5](./plan)

## Goal

`rb_mod_files` serves `createPresignedUpload` and `confirmFileUpload` with the Go key layout and limits; `files.cleanup-orphans` runs on the Go schedule; a `FilesProvider` (attach, release, read URL, get) serves support, chats, photos and users export.

## Spec

ENG-342; ENG-583, ENG-586, ENG-588.

## Files owned

- Create: `apps/rust-api/crates/modules/files/**`, `apps/rust-api/crates/modules/files_port/**` (`pnpm gen rust:module files`; the port crate by hand like `appconfig_port`)
- Create: `apps/rust-api/crates/app/src/modules/files.rs`

## Go to mirror

- `apps/api/module/files/model/{constants,errors,file,jobs}.go`
- `apps/api/module/files/biz/{create_presigned_upload,confirm_upload,attach,release,read_url,get_file,cleanup_orphans,file,deps}.go`
- `apps/api/module/files/storage/{files,store}.go`
- `apps/api/module/files/transport/http/{create_presigned_upload,confirm_file_upload,schemas,routes}.go`
- `apps/api/module/files/port/port.go`
- `apps/api/module/files/module.go`

## Operations, tables, jobs, events

- Ops: `createPresignedUpload` POST /v1/files/uploads, `confirmFileUpload` POST /v1/files/{id}/confirm.
- Tables: `files`.
- Jobs: `files.cleanup-orphans` (cron as Go: `pnpm gen rust:job files cleanup-orphans --cron "<Go spec>"`).

## Steps

1. `pnpm gen rust:module files`; `pnpm gen rust:operation files createPresignedUpload post /files/uploads`, `confirmFileUpload post /files/{id}/confirm`; the job generator.
2. Storage key format, presign TTL, max sizes and allowed types from `packages/core` / Go constants; confirm uses `deps.storage` HEAD as Go.
3. `FilesProvider` with the Go port methods; DTOs in `files_port`.

Always: read the plan's *Design* and *Decisions*, `docs/rust-api-architecture.md` (*Port a Go module*) and the reference module `apps/rust-api/crates/modules/appconfig` first; run `pnpm generate` once so `apps/api/openapi.yaml` exists. Commit on the phase branch (`rust: <what>`, last line the phase id); `git merge plan/rb-5` (never rebase) before the final gate. No database, Docker or dev server. No real tests (ENG-441): each test you would write is a `#[ignore = "test ticket: <scenario>"]` stub next to the code and a line under *Tests needed* in Notes (unit / repo / http / job, file, scenario). Adapters (ENG-570, ENG-583): when the provider is on your base, write the real adapter in `crates/app/src/adapters/<consumer>_<provider>.rs`; otherwise a no-op that returns the neutral value with `// TODO(<provider phase id>)`; replace every `TODO(<this phase id>)` you find. A new library: widely used, never a pre-release, exact pin in `[workspace.dependencies]`, reason in Notes. Small additive edits outside *Files owned* (one `mod` line, one route line) go in Notes. `Cargo.lock` conflicts: take one side, run `cargo check`.

## Acceptance

- [ ] Both operations equal Go; key layout and TTLs listed in Notes next to Go.

## Gates

- [ ] `pnpm gates:rust` (includes `pnpm --filter rust-api check:structure`).
- [ ] `pnpm check:rust-contract`: every operation of this phase is counted as served and equal to Go; none differs.
- [ ] `pnpm --filter rust-api check:enums` and `pnpm --filter rust-api check:schema-names`.
- [ ] Before done: merge `plan/rb-5` and run them again. Work left: `pnpm task status <id> blocked`, never done.

## Notes

- The generator adds one line to `crates/app/src/modules/mod.rs` and the dependency in `rb_app`; RB-5.3 runs beside this phase and adds its own: list the lines here, the coordinator merges both.


## Log
