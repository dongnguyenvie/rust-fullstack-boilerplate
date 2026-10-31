---
title: HF-5.14 API module profiles to the convention
id: HF-5.14
kind: phase
plan: HF-5
status: done
area: api
model: sonnet
brainstorm: no
priority: P0
owner: task/hf-5-14
branch: plan/hf-5
blocked_by: [HF-5.9]
specs: [ENG-36, ENG-37, ENG-81, ENG-91, ENG-102, ENG-103, ENG-350, ENG-352, ENG-355, ENG-471, ENG-474, ENG-480, ENG-484, ENG-486, ENG-488, ENG-510, ENG-517, ENG-567, ENG-569, ENG-571]
created: 2026-10-31
updated: "2026-10-31"
order: 14
started: "2026-10-31"
finished: "2026-10-31"
minutes: 12
---

# HF-5.14 API module profiles to the convention

Plan: [HF-5](./plan)

## Goal

The profiles module follows the one module convention (plan D7, D8) and its review findings are
fixed, with the OpenAPI contract unchanged.

## Spec

D7..D9 of the plan; ENG-350, ENG-352, ENG-355, ENG-471, ENG-473, ENG-481, ENG-567, ENG-571 as
HF-5.1 wrote them; the module's product rules stay as they are.

## Files owned

- Modify: `module/profiles/**`; its own line(s) in `internal/app/modules.go` (shared list, minimal edit, D10); its adapter file
  `internal/app/adapters_<this module>.go`; its debt file `apps/api/tools/checkstructure/tabledebt/<module>.txt` (delete it).
- Create: new `*_reads.go` / `*_writes.go` files in provider modules for the reads this module stops
  doing on their tables (D9.4); existing files of other modules are not edited.

## Steps

1. Read `module/matches` (the reference after HF-5.9) and `pnpm gen api:module --help`; follow D9
   steps 1..6 in order.
2. Findings of this module (review 2026-10-31):
   - `profiles/biz/spotify.go` (433 lines) and the Spotify adapters in `storage/`: the Spotify client is
     a vendor driver behind an interface biz declares (ENG-350) in `module/profiles/spotify/` like
     `auth/idp`; split the use case under ~300 lines (ENG-481).
   - `profiles/biz/public_profile.go:54` 138-line function: split into helpers.
   - 125 `json:` tags in biz → transport.

## Acceptance

- [ ] Constructor `New(d, Providers{…})` (or `New(d)`), D8 shape, one operation per file,
      `routes.go`, wire structs only in `transport/http`.
- [ ] No local copy of `output` / `wrap` / `member` / `first` / `publish`.
- [ ] `tools/checkstructure/tabledebt/<module>.txt` of this module is deleted.
- [ ] `diff` of the contract before / after is empty (D9.1).

## Gates

- [ ] `pnpm gates:api`; no tests. Before done: `git merge plan/hf-5`, run it again.

## Notes

- No `tabledebt/profiles.txt` existed (profiles reads only its own tables), so nothing to delete.
- `profileMembers` / `profilePassports` stay in `internal/app/wiring.go` (not owned; the types they
  name, `biz.Member`, `PublicMember`, `Viewer`, `AppliedPassport`, `PassportPlace`, are unchanged);
  HF-5.27 may move them to `adapters_profiles.go`.
- `port.PublicProfile` and its parts keep the tags (other modules put them on their wire); see the
  HF-5 Decisions entry for HF-5.14. `port.ProfileText` is now `biz.ProfileTextView`.
- Spotify client moved to `module/profiles/spotify/` (`Web`, `Stub`); `biz/spotify.go` (433 lines)
  became one use case per file plus `spotify_session.go`; `PublicProfiles.Run` (138 lines) split
  into `distinctIDs`, `visible`, `load`, `profileOf`, `setAgeAndPlace`; 0 json tags left in biz.
- Contract: `diff` of `openapi.yaml` before / after is empty.

## Log

- 2026-10-31 todo → in-progress (task/hf-5-14)
- 2026-10-31 in-progress → done (task/hf-5-14) in 12m: profiles to the convention: use-case structs, New(d, Providers), one file per operation, wire types in transport/http and port, Spotify client in profiles/spotify, PublicProfiles split; contract identical
