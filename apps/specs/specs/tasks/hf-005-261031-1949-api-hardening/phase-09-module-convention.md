---
title: "HF-5.9 API: one module convention: common helpers, generator, matches as reference, table-ownership gate"
id: HF-5.9
kind: phase
plan: HF-5
status: done
area: api
model: opus
brainstorm: no
priority: P0
owner: task/hf-5-9
branch: plan/hf-5
blocked_by: [HF-5.2, HF-5.6]
specs: [ENG-36, ENG-37, ENG-81, ENG-91, ENG-102, ENG-103, ENG-350, ENG-352, ENG-355, ENG-471, ENG-474, ENG-480, ENG-484, ENG-486, ENG-488, ENG-510, ENG-517, ENG-567, ENG-569, ENG-571]
created: 2026-10-31
updated: "2026-10-31"
order: 9
started: "2026-10-31"
finished: "2026-10-31"
minutes: 24
---

# HF-5.9 API: one module convention: common helpers, generator, matches as reference, table-ownership gate

Plan: [HF-5](./plan)

## Goal

The one module convention exists in code: `common/httpx` and `dbtx.First`, the `Providers`
constructor and its boot check, `pnpm gen api:module` / `api:operation` writing exactly the D8 shape,
`matches` rewritten as the reference, and the table-ownership check with its debt list.

## Spec

ENG-350, ENG-352, ENG-355, ENG-480, ENG-512, ENG-517, ENG-567, ENG-571 as HF-5.1 wrote them; D7..D9.

## Files owned

- Create: `common/httpx/`, `internal/app/providers.go`, `tools/checkstructure/tables.go`,
  `tools/checkstructure/table_debt/<module>.txt` (one file per offending module).
- Modify: `common/dbtx/dbtx.go` (`First[T]` if HF-5.2 did not add it), `scripts/gen/targets/api.mjs`
  and `scripts/gen/lib/go.mjs` (D10 owner from here), `scripts/gen/check.mjs` only if a sample
  changes, `tools/checkstructure/main.go`, `module/matches/**`, `internal/app/modules.go` (the
  matches line only), `internal/app/adapters_matches.go` (create), provider files for matches'
  reads per D9.4 (new `*_reads.go` files in swipes, chats, users).

## Steps

1. Findings (review): four constructor styles (`Option` in 11 modules, `Providers` in auth / users,
   positional in chats / support, variadic in realtime); `api:module` writes `biz/service.go` +
   `storage/gorm.go` while `matches` uses `deps.go` + use-case structs + `store.go`; `output[T]`,
   `wrap`, `member()` in 9–10 transport packages, `first[T]` in 11 storage packages, `publish` in 9
   biz packages; ~860 `json:` tags in biz (matches 29); `matches/storage/store.go:47,164,191` reads
   `swipes`, `conversations`, `users`; `likes_you.go:92` `BlurPreview` per tile (DB + S3 HEAD).
2. Table check: every `TableName()` in `module/<m>/model` belongs to `<m>`; a storage file of `<m>`
   that names another module's table (raw SQL `FROM|JOIN|INTO|UPDATE <t>`, `Table("t")`,
   `Model(&other)`) fails unless `<table>` is listed in `table_debt/<m>.txt` (one file per module, so parallel
   module phases each delete their own). Generate the debt files
   from the current code (all 9 offending modules), minus matches after step 4. A table two
   modules map is reported too (auth/users: users, sessions, identities, consents;
   moderation/safety: reports, user_flags) and listed as debt.
3. Generator: `api:module` and `api:operation` write D8 (routes.go, schemas.go, one file per
   operation, mappers in transport, `Providers`); update `api:job` / `api:event` placement if the
   shape moved it; `pnpm gen:check` green.
4. Rewrite `matches` per D9 (all steps), batch `BlurPreview`.
5. `internal/app/providers.go`: reflect over a `Providers` struct, fail at boot naming a nil
   interface field; call it for matches now (other modules call it in their phase).

## Acceptance

- [ ] `pnpm gen api:module sample` in a scratch worktree writes the same file set as `module/matches`
      (gen:check does this).
- [ ] `check:structure` fails when a debt file is removed while its reads remain.
- [ ] matches: contract diff empty (D9.1).

## Gates

- [ ] `pnpm gates:api`, `pnpm gen:check`. Before done: `git merge plan/hf-5`, run them again.

## Notes

- pnpm gen api:component <existing> <driver> writes a Ping driver and a new <name>test suite, wrong for a component whose interface and internal/testutil/contract suite exist (HF-5.4 wrote the Redis drivers by hand). Make api:component add a driver sub-package + contract hookup to an existing component (ENG-512, ENG-517). (from HF-5.4)

- HF-5.9: the debt folder is `apps/api/tools/checkstructure/tabledebt/` (ENG-480 says `table_debt`,
  but directory names have no `_` under `apps/api`, check:structure); HF-5.28 fixes the rule text.
- HF-5.9: files outside "Files owned", each new and needed by D9.4: `module/{swipes,chats,users}/matches_reads.go`
  (the module-root accessor of the reads, since a provider's module.go is not edited) and the photos
  batch `module/photos/{biz,port}/matches_reads.go` (`BlurPreviews`, one photo read for all tiles);
  HF-5.18 makes `BlurPreview` (likes_blur.go) call the new `blurOf` instead of its own copy.
- HF-5.9: stale docs for HF-5.28: `apps/api/CLAUDE.md` *How to work here* still says a hand-written
  module needs `// gen:operations` in `transport/http/http.go` (now `routes.go`, plus `// gen:store`
  in `biz/deps.go`), and `docs/api-architecture.md` walks the old matches (`Matches`, `Reader`,
  `WithProviders`).
- HF-5.9: `internal/app/export.go` still names `matchesbiz.ExportMatch` (now an alias of
  `model.ExportMatch`, the export file format); HF-5.27 can read it from the port.
- HF-5.9: likes-you filters inactive members after the swipes read (users `ActiveAmong`), so with
  more than 1000 likers the count can come out below the SQL join's; the client shows 99+ anyway.

## Log

- 2026-10-31 todo → in-progress (task/hf-5-9)
- 2026-10-31 in-progress → done (task/hf-5-9) in 24m: common/httpx (Output, Wrap, MemberID); internal/app/providers.go provide() boot check; matches rewritten to D8 (use case per file, Providers, wire types + mappers in transport/http, no json tags in biz), its swipes/conversations/users reads moved to batch port calls (new *_reads.go in swipes, chats, users, photos BlurPreviews), contract unchanged; check:structure table-ownership gate with tabledebt/<module>.txt for 9 modules; api:module/api:operation/api:job/api:event write the matches shape, gen:check checks the file set (98/98)
