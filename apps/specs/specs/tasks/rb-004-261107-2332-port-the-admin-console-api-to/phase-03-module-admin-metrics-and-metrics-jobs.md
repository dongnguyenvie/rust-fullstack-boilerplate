---
title: "RB-4.3 Module admin: metrics and metrics jobs"
id: RB-4.3
kind: phase
plan: RB-4
status: in-progress
area: rust
model: sonnet
brainstorm: no
priority: P1
owner: Nolan
branch: task/rb-4-3
blocked_by: [RB-4.1]
specs: [ADM-40]
created: 2026-11-07
updated: "2026-11-08"
order: 3
started: "2026-11-08"
started_at: "2026-11-08T06:24:20.161Z"
---

# RB-4.3 Module admin: metrics and metrics jobs

Plan: [RB-4](./plan)

## Goal

`adminMetrics` is served from `daily_metrics`; `admin.metrics.daily` (cron as Go) computes the day from every module's counts (no-op adapters for modules not ported) and `admin.metrics.backfill` fills history once as Go.

## Spec

ADM-40..46; ENG-588; ENG-570.

## Files owned

- Create: `apps/rust-api/crates/modules/admin/src/app/{metrics,compute_metrics,report_metrics,metrics_daily,metrics_backfill,initial_backfill}.rs`
- Create: `apps/rust-api/crates/modules/admin/src/http/admin_metrics.rs`
- Create: `apps/rust-api/crates/modules/admin/src/infra/daily_metrics.rs`
- Create: `apps/rust-api/crates/app/src/adapters/admin_metrics.rs` (users real via RB-3.9; chats TODO(RB-7.5), photos TODO(RB-7.3), safety TODO(RB-7.2), moderation TODO(RB-7.6), subscriptions TODO(RB-7.8))
- Modify: `apps/rust-api/crates/modules/admin/src/{lib.rs,domain/jobs.rs}` (job lines)

## Go to mirror

- `apps/api/module/admin/biz/{metrics,compute_metrics,report_metrics,metrics_daily,metrics_backfill,initial_backfill}.go`
- `apps/api/module/admin/model/jobs.go`
- `apps/api/module/admin/storage/daily_metrics.go`
- `apps/api/module/admin/transport/http/admin_metrics.go`
- `apps/api/module/users/member_metrics.go` (users side)

## Operations, tables, jobs, events

- Ops: `adminMetrics` GET /v1/admin/metrics.
- Jobs: `admin.metrics.daily` (`pnpm gen rust:job admin metrics-daily --cron "<Go spec>"`, then rename the job to the Go name `admin.metrics.daily`), `admin.metrics.backfill`.
- Tables: `daily_metrics`.

## Steps

1. Read `model/jobs.go` for the names, cron and payload; the generator names jobs `<module>.<job-name>`: keep the Go name exactly (edit the constant after generating).
2. Metric keys, day boundary (UTC) and upsert as Go; the counts consumer trait per source module in `admin/src/app/metrics.rs`.
3. Backfill on boot only when the table is empty, as `initial_backfill.go`.

Always: read the plan's *Design* and *Decisions*, `docs/rust-api-architecture.md` (*Port a Go module*) and the reference module `apps/rust-api/crates/modules/appconfig` first; run `pnpm generate` once so `apps/api/openapi.yaml` exists. Commit on the phase branch (`rust: <what>`, last line the phase id); `git merge plan/rb-4` (never rebase) before the final gate. No database, Docker or dev server. No real tests (ENG-441): each test you would write is a `#[ignore = "test ticket: <scenario>"]` stub next to the code and a line under *Tests needed* in Notes (unit / repo / http / job, file, scenario). Adapters (ENG-570, ENG-583): when the provider is on your base, write the real adapter in `crates/app/src/adapters/<consumer>_<provider>.rs`; otherwise a no-op that returns the neutral value with `// TODO(<provider phase id>)`; replace every `TODO(<this phase id>)` you find. A new library: widely used, never a pre-release, exact pin in `[workspace.dependencies]`, reason in Notes. Small additive edits outside *Files owned* (one `mod` line, one route line) go in Notes. `Cargo.lock` conflicts: take one side, run `cargo check`.

## Acceptance

- [ ] Job names, cron and metric keys listed in Notes next to Go; `adminMetrics` equal in `check:rust-contract`.

## Gates

- [ ] `pnpm gates:rust` (includes `pnpm --filter rust-api check:structure`).
- [ ] `pnpm check:rust-contract`: every operation of this phase is counted as served and equal to Go; none differs.
- [ ] `pnpm --filter rust-api check:enums` and `pnpm --filter rust-api check:schema-names`.
- [ ] Before done: merge `plan/rb-4` and run them again. Work left: `pnpm task status <id> blocked`, never done.

## Notes

- Shared one-line edits (RB-4.2 / RB-4.4 run beside this phase): `mod` and route lines; list them here.


## Log

- 2026-11-08 todo → in-progress (Nolan)
