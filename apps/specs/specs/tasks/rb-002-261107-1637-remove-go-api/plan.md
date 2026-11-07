---
title: "RB-2 Remove the Go API: Rust contract and schema, delete apps/api"
id: RB-2
kind: plan
priority: P1
owner:
specs: []
mode: coordinated
planBranch: plan/rb-2
created: 2026-11-07
order: 2
---

# RB-2 Remove the Go API: Rust contract and schema, delete apps/api

## Overview

The last plan of the port: when every module runs on the Rust API, the clients move to the Rust
contract, the schema moves to sqlx migrations, and `apps/api` (Go) is deleted with every script,
gate, config and CI line that names it. Nothing Go is left in `apps/`.

**Starts only after the port.** Every phase is `blocked` until RB-1 and every module-port plan
(RB-3 and later) are done; when a port plan is created, its test phase is added to `blocked_by` of
RB-2.1 and RB-2.2 (`pnpm task set RB-2.1 blocked_by=...`), then the phases go back to `todo`.

## Spec

RB-1.2 Rust rules; ENG-562 (withdrawn stubs, never deleted rows); ENG-400 (one baseline);
`docs/new-project.md` §3.9 *An app not built* (removing an app whole).

## Design

<!-- Modules, models, operations, screens; which generators run. When several designs are real,
     2–3 options with trade-offs and the one chosen. Link the architecture docs, do not repeat them. -->

## Sizing

<!-- Size first, then the phases: list the units of work (modules, screens, operations, docs) with a
     rough size each; one phase = one unit a worker finishes in one sitting (one module or one
     vertical slice, not two). The phase count follows from this list, not from a fixed number. Note
     which units can run in parallel (waves of 3–4 workers) and which phase builds the generators and
     checks the others use. -->

## Decisions

- 2026-11-07 (owner): there must be a task that removes Go from `apps/`; this plan is it.
- 2026-11-07: the Rust API keeps the folder `apps/rust-api` (no rename back to `apps/api`).

## Phases

<!-- Filled by `pnpm task phase`; one `test` phase last, blocked by all others. -->

| Phase | Title | Area | Model | Brainstorm | Blocked by |
|---|---|---|---|---|---|
| [RB-2.1](./phase-01-clients-rust-contract) | Clients on the Rust contract: Orval inputs and API checks | infra | sonnet | no | RB-1.20 |
| [RB-2.2](./phase-02-sqlx-migrations) | Schema on sqlx migrations: one baseline, cli migrate, Rust seed | rust | opus | no | RB-1.20 |
| [RB-2.3](./phase-03-delete-go) | Delete apps/api and every Go script, gate, config and CI line | infra | sonnet | no | RB-2.1, RB-2.2 |
| [RB-2.4](./phase-04-spec-docs-no-go) | Spec and docs without Go: withdraw Go rules, rewrite guides | docs | sonnet | no | RB-2.3 |
| [RB-2.5](./phase-05-tests) | Tests: full suite and web smoke on the Rust API only | test | sonnet | no | RB-2.1, RB-2.2, RB-2.3, RB-2.4 |
<!-- phases:end -->

## Success criteria

- [ ] <!-- observable result, rule IDs it proves -->

## Out of scope

-

## Open questions

-
