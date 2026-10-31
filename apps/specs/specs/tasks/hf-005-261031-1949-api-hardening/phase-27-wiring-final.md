---
title: "HF-5.27 API: wiring cleanup and the table-ownership gate without debt"
id: HF-5.27
kind: phase
plan: HF-5
status: in-progress
area: api
model: opus
brainstorm: no
priority: P0
owner: task/hf-5-27
branch: plan/hf-5
blocked_by: [HF-5.13, HF-5.14, HF-5.15, HF-5.16, HF-5.17, HF-5.18, HF-5.19, HF-5.20, HF-5.23, HF-5.24, HF-5.25, HF-5.26, HF-5.32, HF-5.33]
specs: [ENG-36, ENG-37, ENG-81, ENG-91, ENG-102, ENG-103, ENG-350, ENG-352, ENG-355, ENG-471, ENG-474, ENG-480, ENG-484, ENG-486, ENG-488, ENG-510, ENG-517, ENG-567, ENG-569, ENG-571]
created: 2026-10-31
updated: "2026-10-31"
order: 27
started: "2026-10-31"
started_at: "2026-10-31T15:14:11.707Z"
---

# HF-5.27 API: wiring cleanup and the table-ownership gate without debt

Plan: [HF-5](./plan)

## Goal

`internal/app` is glue only and reads top-down; `tabledebt/` is deleted and `check:structure`
fails on any cross-module table read again with no allowlist (ENG-480).

## Spec

ENG-480, ENG-567, ENG-570, ENG-571 as HF-5.1 wrote them; D7, D9.

## Files owned

- Modify / delete: `internal/app/modules.go`, `internal/app/wiring.go`, `internal/app/noop.go`,
  `internal/app/adapters_*.go`, `internal/app/safety.go`, `internal/app/admin_index.go`,
  `internal/app/conventions.go`, `tools/checkstructure/*`, `apps/api/CLAUDE.md` (the module rules
  section only; the docs phase does the rest).

## Steps

1. Findings (review): `modules.go` is a hand-ordered graph with late binding through the `wiring`
   struct and `latePassports`; ~26 adapter types (~950 lines) across `internal/app`.
2. Group adapters one file per consumer module (`adapters_<consumer>.go`), each adapter only
   mapping types; no rule logic left in `internal/app` (HF-5.13 / HF-5.24 moved export and push).
3. `modules.go`: build providers first, then consumers, each `New(d, x.Providers{…})` with named
   fields; the late-binding `wiring` struct only where a real cycle remains, each with a one-line
   comment naming the cycle; `providers.go` checks every module's Providers.
4. Delete `tools/checkstructure/tabledebt/` and the allowlist code; `check:structure` green.
5. `pnpm gen:check`: a generated module wires into the new `modules.go` with one line.

## Acceptance

- [ ] `tools/checkstructure` has no allowlist; planted cross-module read fails.
- [ ] `git grep -n "func.*biz\|enum\." internal/app/adapters_*.go` shows mapping only (review by
      reading).
- [ ] Contract diff empty against HF-5.9's snapshot.

## Gates

- [ ] `pnpm gates:api`, `pnpm gen:check`, `pnpm typecheck:all`. Before done: `git merge plan/hf-5`,
      run them again.

## Notes

- From HF-5.9: internal/app/export.go still names matchesbiz.ExportMatch (alias of model.ExportMatch); read it from the matches port. Late-bound provider holders live in internal/app/adapters_<consumer>.go. (from HF-5.9)
- From HF-5.21: safetyMembers methods still live in internal/app/wiring.go; move them to adapters_safety.go. biz/export.go types of safety keep json tags because internal/app/export.go embeds them in the export file (HF-5.13 moves export into users; then decide whether export file types belong in each module's port). (from HF-5.21)
- From HF-5.22: check:structure does not apply the biz/storage/transport layer rules or the dbtx txCarrier rule inside module sub-folders (moderation/screening, moderation/verification, notifications/marketing, users/passport): extend the gate to sub-folders (ENG-350, ENG-471, ENG-489). (from HF-5.22)
- From HF-5.14: profileMembers and profilePassports adapters still live in internal/app/wiring.go; move them to adapters_profiles.go. (from HF-5.14)
- From HF-5.20: module order still matters for realtime: matches appends its realtime frames to /v1/realtime from its own documentRealtime call, so realtime must be registered before matches. Make the matches port implement realtime's RealtimeEvents source (realtime.Providers.Sources, Catalog) and drop documentRealtime, so modules.go order is free; contract stays byte-identical. (from HF-5.20)

## Log

- 2026-10-31 todo → in-progress (task/hf-5-27)
