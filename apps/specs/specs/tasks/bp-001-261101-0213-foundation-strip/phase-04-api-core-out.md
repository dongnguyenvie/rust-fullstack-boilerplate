---
title: "BP-1.4 API: dating core out (profiles, discovery, swipes, matches) and wiring"
id: BP-1.4
kind: phase
plan: BP-1
status: done
area: api
model: opus
brainstorm: no
priority: P0
owner: Nolan
branch: task/bp-1-4
blocked_by: [BP-1.1]
specs: []
created: 2026-11-01
updated: "2026-11-01"
order: 4
started: "2026-11-01"
finished: "2026-11-01"
minutes: 5
---

# BP-1.4 API: dating core out (profiles, discovery, swipes, matches) and wiring

Plan: [BP-1](./plan)

## Goal

Modules `profiles`, `discovery`, `swipes`, `matches` are deleted and `go build ./...` / `go vet ./...` pass with every kept module still wired; consumers whose provider is gone get a no-op or lose the field (§3.6 steps 1–5 for these four).

## Spec

ENG-570; `docs/new-project.md` §3.6, pitfalls 1, 2, 3, 13.

## Files owned

- Delete: `apps/api/module/{profiles,discovery,swipes,matches}/`, `internal/app/adapters_{profiles,swipes,matches}.go`, the dating HTTP tests `internal/app/{dating,deck}_http_test.go`, their `internal/enum` files (`profile.go`, `swipe.go`, …) and `internal/testutil` builders/suites.
- Modify (wiring owner): `internal/app/modules.go`, `providers.go`, `events.go`, the remaining `adapters_*.go`, `internal/platform/deps.go` / `internal/app/deps.go` only if a field served only these modules; in kept modules ONLY the minimal lines that import the removed modules (chats `module.go` match listeners → leave a `// TODO(BP-1.5)` and drop the listen lines; notifications push gate fields → BP-1.11 cleans; admin sources; users providers).
- Not owned: `migrations/`, `common/apperror/codes.go`, `packages/core`, `module/users/registry.go` (BP-1.13).

## Steps

1. Delete the four modules, `go build ./...`, follow the compiler (§3.6 order).
2. Every removed provider field of a kept consumer: drop it, or bind a neutral no-op in that consumer's `adapters_<consumer>.go` with `// TODO(BP-1.x)` naming the owning phase.
3. `realtime.New`: drop `mt` from Sources.
4. Leave the old enum values / error codes / tables in place if still referenced by `codes.go` or the baseline — BP-1.13 removes them; list them in Notes.
5. `pnpm --filter api typecheck` (go vet compiles `_test.go`): fix compile errors in kept tests by deleting dating-only cases.
6. In Notes: per kept module, the TODOs you left for BP-1.5..1.12.

Always: commit on `task/bp-1-4` as you go (`<area>: <what>`, last line `BP-1.4`), merge `origin/plan/bp-1` (never rebase) before the final gate, push the branch `task/bp-1-4` to origin (never `plan/bp-1` / `master`). Placeholders only, no real tests (owner rule): a test you would write becomes a named skipped stub next to the code (Go `t.Skip("test ticket: <scenario>")`, TS `it.todo("<scenario>")`) and a line under *Tests needed* in Notes.

## Acceptance

- [x] `ls apps/api/module` has no profiles/discovery/swipes/matches; `go build ./... && go vet ./...` pass; API boots wiring-wise (`go run ./cmd/openapi` exits 0).

## Gates

- [x] `gofmt`, `go vet`, `golangci-lint` via `pnpm --filter api lint` + `pnpm --filter api typecheck`. `check:enums`, `check:user-data`, `check:migrations`, `check:openapi` may be red until BP-1.13: list which in Notes.

## Notes

- Shipped: `module/{profiles,discovery,swipes,matches}/`, `adapters_{profiles,swipes,matches}.go` and
  `internal/app/{dating,deck}_http_test.go` deleted; `modules.go` rewired (realtime `Sources` = chats
  only, admin metric sources and member sections without swipes / matches / profiles). `pnpm gates:api`
  green, every check included (`check:enums`, `check:user-data`, `check:migrations`, `check:openapi`
  pass: 168 operations); `go run ./cmd/openapi` exits 0.
- Kept providers bound to no-ops (field kept, `// TODO(BP-1.x)` on each):
  - BP-1.5 chats: `adapters_chats.go` `chatsNoProfiles` (Profiles, ProfileDetails), `chatsNoMatches`
    (Matches). In chats, chats-local `biz.PublicProfile` (userId, firstName), `biz.ChatsProfile` and
    `biz.ChatsMatch` replace the profiles / matches port types; the `matches.created` / `unmatched`
    listen lines are dropped (`biz.NewOnMatchCreated` / `NewOnMatchUnmatched` left, now unused).
    With no match every conversation reads as inactive until the ConversationGate lands.
  - BP-1.6 moderation: `moderationAccounts.EndMatches` no-op; `moderationNoProfiles` for
    `ProfileFields` and `Badges`.
  - BP-1.8 users: `usersExports` Profile / Matches / Swipes return empty. Users still exposes
    `ProfilesReads`, `MatchesReads` (moderation `DemoMembers` uses it), `SwipesReads`,
    `DiscoveryReads`, `Passports`: unused or to slim.
  - BP-1.10 safety: `safetyNoMatches` (MatchEnder, EndedMatches), `safetyNoSwipes` (Swipes);
    `Snapshot` keeps the first name and live photos (profile text empty).
  - BP-1.11 notifications: `adapters_notifications.go` `notificationsNoMatches`,
    `notificationsNoSwipes`; `biz.MatchState` replaces `matchesport.State`; the match created /
    extended and super-liked listen lines dropped (`NewOnMatchCreated`, `NewOnMatchExtended`,
    `NewOnSuperLiked` left, unused).
  - BP-1.7 subscriptions (`Balances`, `DiscoveryReads`) and BP-1.9 photos (`DiscoveryReads`, profile
    video): ports now without a consumer.
- Left in place for BP-1.13 / BP-1.21: `internal/enum/profile.go` (seed `cmd/seed/demo.go` uses
  `LookingForValues`) and `swipe.go` (notifications push gate `SwipeActionSuperLike`); the
  profiles / discovery / swipes / matches tables, registry rows and error codes; `cmd/seed/demo.go`
  still inserts into `profiles` / `discovery_preferences` / `swipes`.
- Kept tests: the non-dating helpers (`member`, `activeMember` without the profile and discovery
  rows nor `interestedIn`, `mustExec`, `testutilCode`) moved to the new
  `internal/app/members_http_test.go`; `internal/testutil` had no dating builders.
- Not run (owner rule): `pnpm --filter api test`. Client gates (web / mobile api generate and
  typecheck) go red as expected (ENG-564).
- Tests needed: http `internal/app/members_http_test.go` helpers still boot an ACTIVE member;
  unit `module/chats/biz` conversations list with no match source (BP-1.5 replaces); http
  `internal/app/moderation_http_test.go` ban without matches; integration boot of api and worker
  with the reduced module list (`go run ./cmd/worker`).

## Log

- 2026-11-01 todo → in-progress (Nolan)
- 2026-11-01 in-progress → done (Nolan) in 5m: 4 dating modules deleted, wiring and no-op ports with TODO(BP-1.x), pnpm gates:api green
