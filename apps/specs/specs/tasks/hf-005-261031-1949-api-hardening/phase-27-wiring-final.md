---
title: "HF-5.27 API: wiring cleanup and the table-ownership gate without debt"
id: HF-5.27
kind: phase
plan: HF-5
status: done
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
finished: "2026-10-31"
minutes: 17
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

- [x] `tools/checkstructure` has no allowlist; planted cross-module read fails.
- [x] `git grep -n "func.*biz\|enum\." internal/app/adapters_*.go` shows mapping only (review by
      reading).
- [x] Contract diff empty against HF-5.9's snapshot.

## Gates

- [x] `pnpm gates:api`, `pnpm gen:check`, `pnpm typecheck:all`. Before done: `git merge plan/hf-5`,
      run them again.

## Notes

- From HF-5.9: internal/app/export.go still names matchesbiz.ExportMatch (alias of model.ExportMatch); read it from the matches port. Late-bound provider holders live in internal/app/adapters_<consumer>.go. (from HF-5.9)
- From HF-5.21: safetyMembers methods still live in internal/app/wiring.go; move them to adapters_safety.go. biz/export.go types of safety keep json tags because internal/app/export.go embeds them in the export file (HF-5.13 moves export into users; then decide whether export file types belong in each module's port). (from HF-5.21)
- From HF-5.22: check:structure does not apply the biz/storage/transport layer rules or the dbtx txCarrier rule inside module sub-folders (moderation/screening, moderation/verification, notifications/marketing, users/passport): extend the gate to sub-folders (ENG-350, ENG-471, ENG-489). (from HF-5.22)
- From HF-5.14: profileMembers and profilePassports adapters still live in internal/app/wiring.go; move them to adapters_profiles.go. (from HF-5.14)
- From HF-5.20: module order still matters for realtime: matches appends its realtime frames to /v1/realtime from its own documentRealtime call, so realtime must be registered before matches. Make the matches port implement realtime's RealtimeEvents source (realtime.Providers.Sources, Catalog) and drop documentRealtime, so modules.go order is free; contract stays byte-identical. (from HF-5.20)

- HF-5.27: `internal/app` is now `modules.go` (providers built before consumers, top-down, one
  `<consumer>Late` holder per consumer built before a provider it needs, each field naming the
  cycle: auth ↔ users, auth ↔ moderation, subscriptions ↔ users, photos ↔ users, users ↔
  moderation, users ↔ profiles/matches/swipes/chats/safety (export), safety ↔
  profiles/matches/chats/swipes, matches ↔ swipes, matches ↔ chats, moderation ↔ admin) and
  `adapters_<consumer>.go` (auth, subscriptions, photos, users, profiles, safety, matches, swipes,
  moderation) that only map types; `wiring.go` and `adapters_notifications.go` are gone
  (notifications takes admin directly). `tabledebt/` and the allowlist code are gone; the
  biz/storage/transport layer rules and the dbtx rule now apply inside module sub-folders
  (moderation/screening, moderation/verification). Contract byte-identical.
- HF-5.27 files outside *Files owned* (coordinator: option a): rules moved out of `internal/app`
  into new provider files `module/users/{,port/,biz/}profiles_reads.go` (Visible status filter,
  default locale) and `safety_reads.go` (Exists, Shown status filter, Identities split),
  `module/chats/{,port/,biz/}safety_reads.go` (Shared, OfPair, Last; `port.Chats` loses OfPair and
  LastMessages); safety's Cards no longer filters blocks (ReportableContacts already does, doc in
  `safety/biz/reportable_contacts.go`). HF-5.20's note: matches is a realtime Source
  (`module/matches/realtime_events.go`, `Event.Envelope` in `realtime/port`, the catalog sorted by
  component name), `documentRealtime` deleted, so module order is free. Export comments in
  chats/matches/profiles `biz/export.go` name `adapters_users.go`.
- For HF-5.28 (docs): `apps/api/README.md` 72-73, `docs/api-architecture.md` 24 and 94,
  `docs/new-project.md` 48, 61-63, 248, 381, 383, 427 still name `wiring.go`, `noop.go`,
  `export.go`, `banList` / `sanctionAppeals`; describe `adapters_<consumer>.go` and the
  `<consumer>Late` holders. The export file types are still the providers' `biz` aliases
  (HF-5.9 / HF-5.21 notes): moving them to each port is open.
- repo-skills: the worker brief says checks are "all of `pnpm gates:api`" while the ticket's Gates
  also list `pnpm gen:check` and `pnpm typecheck:all`; the brief should copy the ticket's Gates.

## Log

- 2026-10-31 todo → in-progress (task/hf-5-27)
- 2026-10-31 in-progress → done (task/hf-5-27) in 17m: internal/app top-down: providers before consumers, <consumer>Late holders only on real cycles, adapters_<consumer>.go mapping only (rules moved to users/chats *_reads.go); wiring.go gone; tabledebt and allowlist deleted, layer rules in module sub-folders; matches a realtime Source; contract identical
