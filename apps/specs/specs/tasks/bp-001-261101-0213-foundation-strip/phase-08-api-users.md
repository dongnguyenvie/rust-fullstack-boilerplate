---
title: "BP-1.8 API: users adapted, member directory"
id: BP-1.8
kind: phase
plan: BP-1
status: done
area: api
model: sonnet
brainstorm: no
priority: P0
owner: Nolan
branch: task/bp-1-8
blocked_by: [BP-1.4]
specs: []
created: 2026-11-01
updated: "2026-11-01"
order: 8
started: "2026-11-01"
finished: "2026-11-01"
minutes: 7
---

# BP-1.8 API: users adapted, member directory

Plan: [BP-1](./plan)

## Goal

`users` is adapted per §2 and serves a member directory.

## Spec

Rules from BP-1.3 Notes (merge `plan/bp-1` first if BP-1.3 is merged); `docs/new-project.md` §2 row for `users`.

## Files owned

- Modify/delete: `apps/api/module/users/**`, its `internal/app/adapters_users.go` and its own adapter entries, its `internal/enum/<users>.go` and matching `packages/core/src/enums|constants/<users>.ts` (ENG-574), `internal/app/adapters_users.go`.
- Not owned: other modules, `migrations/`, `common/apperror/codes.go`, `module/users/registry.go`, `modules.go` beyond this module's `New(...)` call (BP-1.13 owns shared files; list needed changes in Notes).

## Steps

1. Merge `origin/plan/bp-1`. Read the module and §2.
2. Cut: birthday, gender, interestedIn, location, underage block, passports, dating onboarding steps (onboarding = `name` only, then `ACTIVE`, pitfall 10). Keep account, identities, email/phone change, delete + purge, export, locale, last-active. Add `GET /v1/members` (BP-1.3 rule) via `pnpm gen api:operation`; it reads blocks through a consumer-declared port answered by safety (`adapters_users.go`). Adapt export sources and admin index in `adapters_users.go` to kept modules only (pitfall 3).
3. Remove the cut operations from `transport/http`, biz files, storage files, jobs/listeners (`model/jobs.go`), and their `port` methods if no kept consumer uses them.
4. Tables you no longer use, error code groups to drop, registry rows: list in Notes for BP-1.13 (do not edit the baseline).
5. Resolve every `TODO(BP-1.8)` left by BP-1.4.

Always: commit on `task/bp-1-8` as you go (`<area>: <what>`, last line `BP-1.8`), merge `origin/plan/bp-1` (never rebase) before the final gate, push the branch `task/bp-1-8` to origin (never `plan/bp-1` / `master`). Placeholders only, no real tests (owner rule): a test you would write becomes a named skipped stub next to the code (Go `t.Skip("test ticket: <scenario>")`, TS `it.todo("<scenario>")`) and a line under *Tests needed* in Notes.

## Acceptance

- [ ] `module/users` holds only the kept behaviour; `go build ./... && go vet ./...` pass.

## Gates

- [ ] `pnpm --filter api lint`, `pnpm --filter api typecheck`, `pnpm format:check`. Shared checks (`check:enums`, `check:user-data`, `check:migrations`, `check:openapi`) may stay red until BP-1.13: list them.

## Notes

Shipped: onboarding is `name` only (ACC-180..183: `nextStep` NAME / DONE, `updateOnboarding` saves `firstName`, `completeOnboarding` needs the name and the current consent); cut birthday / gender / interestedIn / location / underage block / passports (columns off the `User` entity, operations, biz, storage, `geocoding`, jobs untouched: purge, Apple revoke, export, sweeps stay); new `GET /v1/members` (`members`, `first` ≤ 50 default 20, `query` name filter, newest first) and `GET /v1/members/{memberId}` (`member`, NOT_FOUND when not ACTIVE or blocked) written by hand after `pnpm gen api:operation` (ACC-190..195); the directory reads blocks through `biz.Blocks` (`adapters_users.go` → safety `BlockedIDs`) and photos through `biz.Photos.FirstPhotoURLs` (→ photos `VisiblePhotos`, first photo). Export loses profile, matches, swipes and the video. `DiscoveryReads`, `ProfilesReads`, `SwipesReads` module accessors and their port / storage removed; `OnboardingStep` is `NAME`, `DONE` (Go and `packages/core`). Admin `member` section is `firstName`, `locale`, `paused`.

For BP-1.13 (shared files):

- `module/users/registry.go`: drop the rows `underage_blocks`, `passports`, `passport_recents`.
- Baseline: drop tables `underage_blocks`, `passports`, `passport_recents`; drop `users` columns `birthday`, `birthday_confirmed_at`, `gender`, `interested_in`, `lat`, `lng`, `location_updated_at`.
- `common/apperror/codes.go` and `packages/core` error codes no longer used by users: `UNDERAGE`, `INVALID_BIRTHDAY`, `BIRTHDAY_LOCKED`, `INVALID_LOCATION`, `PLACE_NOT_FOUND`, `ENTITLEMENT_REQUIRED` (check other modules first).
- Config: `Users.LocationMinIntervalS` / `USERS_LOCATION_MIN_INTERVAL_S` is unused (`internal/config/config.go`, env examples).
- `internal/app/modules.go`: I edited the `users.New(...)` providers (dropped `Entitlements`, `Photos` now `usersPhotos{}`, added `Blocks`) and one line `exports.safety, usLate.safety = sf, sf.Port()`; both are in the users wiring.
- Shim left on purpose: `users.Module.Passports()` returns a no-op (`module/users/passports.go`, `port/passports.go`) because `modules.go` and `adapters_subscriptions.go` (BP-1.7) still call `ClearPassport`; delete both with that provider.
- `MatchesReads` (users) still has `ActiveAmong` and `DemoAmong`; moderation uses `DemoAmong` through `modules.go` (`DemoMembers: us.MatchesReads()`), rename / trim when BP-1.6 and 1.13 settle it. Same for `ChatsReads` (BP-1.5) and `SafetyReads.Shown` (past contacts, BP-1.10).
- `cmd/seed` still sets `gender` / `birthday` / location on members (BP-1.21); `usersAdminIndex.PaidAmong(tier)` still uses `enum.SubscriptionTier` (BP-1.12).
- Clients: `OnboardingStep` lost `BIRTHDAY`, `GENDER`, `INTERESTED_IN`, `PHOTOS`, `LOCATION`; `Me` lost `birthday`, `gender`, `interestedIn`, `lat`, `lng`; operations `confirmBirthday`, `updateLocation`, `searchPlaces`, `myPassport`, `setPassportLocation`, `clearPassportLocation` removed; web and mobile fix this in BP-1.14 / 1.18.

Shared checks: all of `pnpm gates:api` pass on this branch (check:enums, check:user-data and check:migrations too, since the baseline still holds the old tables).

Tests needed (BP-1.23):

- http, `module/users`: `GET /v1/members` excludes self, blocked both ways and non-active members, newest first, cursor paging, `query` filter; `GET /v1/members/{id}` NOT_FOUND when blocked or not ACTIVE.
- unit, `module/users/biz`: `updateOnboarding` rejects an invalid name (`INVALID_FIRST_NAME`); `completeOnboarding` → ACTIVE once name and consent exist, `ONBOARDING_INCOMPLETE` otherwise.
- integration, `module/users`: data export has no profile / matches / swipes files; purge keeps the tombstone.
- the existing `biz/deletion_test.go` was not run (no tests in this ticket).

## Log

- 2026-11-01 todo → in-progress (Nolan)
- 2026-11-01 in-progress → done (Nolan) in 7m: users adapted: name-only onboarding, dating fields/passports/underage cut, GET /v1/members and /v1/members/{id}; gates:api green
