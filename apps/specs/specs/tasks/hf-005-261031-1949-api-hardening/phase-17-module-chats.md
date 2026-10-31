---
title: HF-5.17 API module chats to the convention
id: HF-5.17
kind: phase
plan: HF-5
status: done
area: api
model: opus
brainstorm: no
priority: P0
owner: task/hf-5-17
branch: plan/hf-5
blocked_by: [HF-5.9]
specs: [ENG-36, ENG-37, ENG-81, ENG-91, ENG-102, ENG-103, ENG-350, ENG-352, ENG-355, ENG-471, ENG-474, ENG-480, ENG-484, ENG-486, ENG-488, ENG-510, ENG-517, ENG-567, ENG-569, ENG-571]
created: 2026-10-31
updated: "2026-10-31"
order: 17
started: "2026-10-31"
finished: "2026-10-31"
minutes: 24
---

# HF-5.17 API module chats to the convention

Plan: [HF-5](./plan)

## Goal

The chats module follows the one module convention (plan D7, D8) and its review findings are
fixed, with the OpenAPI contract unchanged.

## Spec

D7..D9 of the plan; ENG-350, ENG-352, ENG-355, ENG-471, ENG-473, ENG-481, ENG-567, ENG-571 as
HF-5.1 wrote them; the module's product rules stay as they are.

## Files owned

- Modify: `module/chats/**`; its own line(s) in `internal/app/modules.go` (shared list, minimal edit, D10); its adapter file
  `internal/app/adapters_<this module>.go`; its debt file `apps/api/tools/checkstructure/tabledebt/<module>.txt` (delete it).
- Create: new `*_reads.go` / `*_writes.go` files in provider modules for the reads this module stops
  doing on their tables (D9.4); existing files of other modules are not edited.

## Steps

1. Read `module/matches` (the reference after HF-5.9) and `pnpm gen api:module --help`; follow D9
   steps 1..6 in order.
2. Findings of this module (review 2026-10-31):
   - Constructor today positional (`module.go:34`): Providers (D7).
   - `chats/provider/` (video calls, GIFs): vendor drivers per ENG-350, one folder name used repo-wide
     for module vendor drivers; pick the name in HF-5.9's template (`<module>/<vendor>/` or
     `<module>/provider/<vendor>/`) — follow what HF-5.9 recorded.
   - `transport/http/http.go` 439 lines and `storage/gorm.go` 421 lines: split per D8.
   - `biz/calls.go` (433 lines, `:430` call timeouts): split; check there is a sweep for stuck calls.
   - Keep HF-5.8's typing throttle.

## Acceptance

- [x] Constructor `New(d, Providers{…})` (or `New(d)`), D8 shape, one operation per file,
      `routes.go`, wire structs only in `transport/http`.
- [x] No local copy of `output` / `wrap` / `member` / `first` / `publish`.
- [x] `tools/checkstructure/tabledebt/<module>.txt` of this module is deleted.
- [x] `diff` of the contract before / after is empty (D9.1).

## Gates

- [x] `pnpm gates:api`; no tests. Before done: `git merge plan/hf-5`, run it again.

## Notes

- From HF-5.6: listeners have no order: chats OnMatchCreated may run after the match's unmatched job; check the match is still active before opening the conversation. (from HF-5.6)
  Done: `biz/open_conversation.go` reads the match (matches `ChatsReads`) before opening and again
  after, closing a conversation whose match ended in between.
- HF-5.17: vendor drivers moved from `chats/provider/` to `chats/gifs`, `chats/video`,
  `chats/classifier` (`module/<m>/<role>/`); recorded with `pnpm task decide` in the plan's
  Decisions, committed on `task/hf-5-17` (the coordinator takes it to `plan/hf-5`).
- HF-5.17: table debt gone: `files` (the key and bucket now come from `Files.Confirm`), `users`
  (`users/{port,biz}/chats_reads.go` `ChatMembers`: status for CHA-28, first name, locale, demo
  flag; unread rows filter senders in biz instead of a SQL join), `profiles`
  (`profiles/{port,biz}/chats_reads.go` `ChatsProfiles` for the icebreakers), `matches`
  (`matches/{port,biz,storage}/chats_reads.go` `MatchesByID`, `PairMatch`). Each provider got a
  module-root `chats_reads.go`; no adapter file in `internal/app` was needed (the ports satisfy the
  chats interfaces). The MESSAGES / FIRST_MESSAGES metrics count per sender in SQL and drop demo
  senders in biz.
- HF-5.17: stuck calls: the sweep exists (CHA-110, CHA-113, `biz/calls.go` `sweep`) but runs only
  when a member starts or reads a call, besides the two delayed `chats.call-timeout` jobs (unique
  ids). A call whose jobs were lost and whose members never come back stays RINGING / ONGOING. A
  periodic backstop like `matches.expiry-sweep` would change CHA-113 ("checked when either member
  starts or reads a call"), so it is left for a spec decision; not done here.
- HF-5.17: cursors and the GIF cache now encode untagged fields (`At`, `ID`, `Offset`); old
  cursors and cache entries still decode (Go JSON matches field names case-insensitively).
- HF-5.17: `port.Chats.MatchSummary` has no consumer outside chats (the `matchConversation`
  operation serves MAT-21); kept, a later cleanup can drop it.
- HF-5.17 for HF-5.28: `phase-06-events-outbox.md` Notes still name `chats/provider/video.go`
  (history only).
- repo-skills: `pnpm task decide` prints "commit plan.md on plan/hf-5", but a coordinated worker
  never commits to the plan branch; it should say to commit it on the task branch and tell the
  coordinator.

## Log

- 2026-10-31 todo → in-progress (task/hf-5-17)
- 2026-10-31 in-progress → done (task/hf-5-17) in 24m: chats on the convention: New(d, Providers{Files, Blocks, Profiles, ProfileDetails, Members, Matches}), one use case per biz file (shared reader/calls helpers), 23 operation files + routes/schemas/realtime in transport/http, vendor drivers in chats/{gifs,video,classifier}, table debt removed via new users/profiles/matches chats_reads.go, OnMatchCreated checks the match is active; contract identical
