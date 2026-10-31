---
title: HF-5.21 API module safety to the convention
id: HF-5.21
kind: phase
plan: HF-5
status: done
area: api
model: sonnet
brainstorm: no
priority: P0
owner: task/hf-5-21
branch: plan/hf-5
blocked_by: [HF-5.9]
specs: [ENG-36, ENG-37, ENG-81, ENG-91, ENG-102, ENG-103, ENG-350, ENG-352, ENG-355, ENG-471, ENG-474, ENG-480, ENG-484, ENG-486, ENG-488, ENG-510, ENG-517, ENG-567, ENG-569, ENG-571]
created: 2026-10-31
updated: "2026-10-31"
order: 21
started: "2026-10-31"
finished: "2026-10-31"
minutes: 9
---

# HF-5.21 API module safety to the convention

Plan: [HF-5](./plan)

## Goal

The safety module follows the one module convention (plan D7, D8) and its review findings are
fixed, with the OpenAPI contract unchanged.

## Spec

D7..D9 of the plan; ENG-350, ENG-352, ENG-355, ENG-471, ENG-473, ENG-481, ENG-567, ENG-571 as
HF-5.1 wrote them; the module's product rules stay as they are.

## Files owned

- Modify: `module/safety/**`; its own line(s) in `internal/app/modules.go` (shared list, minimal edit, D10); its adapter file
  `internal/app/adapters_<this module>.go`; its debt file `apps/api/tools/checkstructure/tabledebt/<module>.txt` (delete it).
- Create: new `*_reads.go` / `*_writes.go` files in provider modules for the reads this module stops
  doing on their tables (D9.4); existing files of other modules are not edited.

## Steps

1. Read `module/matches` (the reference after HF-5.9) and `pnpm gen api:module --help`; follow D9
   steps 1..6 in order.
2. Findings of this module (review 2026-10-31):
   - Dual ownership with moderation of `reports` and `user_flags`: decide the owner by who writes them,
     record with `pnpm task decide HF-5 "…"` before code; the other module reads through the owner's port
     (new `*_reads.go` files).
   - `safety/storage/gorm.go` per D8 (HF-5.2 already moved it to dbtx).

## Acceptance

- [ ] Constructor `New(d, Providers{…})` (or `New(d)`), D8 shape, one operation per file,
      `routes.go`, wire structs only in `transport/http`.
- [ ] No local copy of `output` / `wrap` / `member` / `first` / `publish`.
- [ ] `tools/checkstructure/tabledebt/<module>.txt` of this module is deleted.
- [ ] `diff` of the contract before / after is empty (D9.1).

## Gates

- [ ] `pnpm gates:api`; no tests. Before done: `git merge plan/hf-5`, run it again.

## Notes

- Ownership of `reports`, `report_snapshots`, `user_flags` is safety's (it writes them; HF-5.9 already recorded it in the plan Decisions), so no new decision; moderation (HF-5.22/5.23) reads/resolves them through new `safety` `moderation_reads` files, which this phase did not need to write (safety reads no other module's table, so `tabledebt/safety.txt` never existed).
- `biz/export.go` keeps its json-tagged `Export*` types: `internal/app/export.go` (not owned) embeds them in the export file. Evidence documents (json) moved to `model/evidence.go`.
- `safetyMembers` methods still live in `internal/app/wiring.go` (not owned); `safety.go` became `adapters_safety.go`, plus `safetyObjects` (the offline runtime has no upload provider, so `Providers.Objects` could not be `d.Uploads` directly).

## Log

- 2026-10-31 todo → in-progress (task/hf-5-21)
- 2026-10-31 in-progress → done (task/hf-5-21) in 9m: safety to the convention: use-case structs, Providers + provide(), one file per operation, routes/schemas, storage per table, common/httpx; contract unchanged, gates:api green
