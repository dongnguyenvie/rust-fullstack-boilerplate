---
title: "BP-1.9 API: photos as a member gallery"
id: BP-1.9
kind: phase
plan: BP-1
status: done
area: api
model: sonnet
brainstorm: no
priority: P0
owner: Nolan
branch: task/bp-1-9
blocked_by: [BP-1.4]
specs: []
created: 2026-11-01
updated: "2026-11-01"
order: 9
started: "2026-11-01"
finished: "2026-11-01"
minutes: 24
---

# BP-1.9 API: photos as a member gallery

Plan: [BP-1](./plan)

## Goal

`photos` is a member gallery.

## Spec

Rules from BP-1.3 Notes (merge `plan/bp-1` first if BP-1.3 is merged); `docs/new-project.md` §2 row for `photos`.

## Files owned

- Modify/delete: `apps/api/module/photos/**`, its `internal/app/adapters_photos.go` and its own adapter entries, its `internal/enum/<photos>.go` and matching `packages/core/src/enums|constants/<photos>.ts` (ENG-574), `internal/app/adapters_photos.go`.
- Not owned: other modules, `migrations/`, `common/apperror/codes.go`, `module/users/registry.go`, `modules.go` beyond this module's `New(...)` call (BP-1.13 owns shared files; list needed changes in Notes).

## Steps

1. Merge `origin/plan/bp-1`. Read the module and §2.
2. Cut: profile video, blur copies, profile-specific ordering ties to `profiles`, photo-review hooks into moderation screening. Keep upload (HEIC→JPEG, metadata strip via `component/imageproc`), list own, delete, reorder, read another member's gallery (refused when blocked, through a port answered by safety).
3. Remove the cut operations from `transport/http`, biz files, storage files, jobs/listeners (`model/jobs.go`), and their `port` methods if no kept consumer uses them.
4. Tables you no longer use, error code groups to drop, registry rows: list in Notes for BP-1.13 (do not edit the baseline).
5. Resolve every `TODO(BP-1.9)` left by BP-1.4.

Always: commit on `task/bp-1-9` as you go (`<area>: <what>`, last line `BP-1.9`), merge `origin/plan/bp-1` (never rebase) before the final gate, push the branch `task/bp-1-9` to origin (never `plan/bp-1` / `master`). Placeholders only, no real tests (owner rule): a test you would write becomes a named skipped stub next to the code (Go `t.Skip("test ticket: <scenario>")`, TS `it.todo("<scenario>")`) and a line under *Tests needed* in Notes.

## Acceptance

- [ ] `module/photos` holds only the kept behaviour; `go build ./... && go vet ./...` pass.

## Gates

- [ ] `pnpm --filter api lint`, `pnpm --filter api typecheck`, `pnpm format:check`. Shared checks (`check:enums`, `check:user-data`, `check:migrations`, `check:openapi`) may stay red until BP-1.13: list them.

## Notes

- Rewrite PRO-20..28 citations to the PHO rules of photos.md (mapping in BP-1.3 Notes). (from BP-1.2)

- Shipped: `module/photos` is the gallery only (PHO-1..12): `createPhotoUpload` (flat `{ uploadId, url, headers, expiresAt }`), `confirmPhotoUpload` (imageproc normalisation inline, dimensions from the decoded image), `myPhotos` / `reorderPhotos` (body `{ ids }`) / `memberPhotos` return `{ data }`, `deletePhoto` (no minimum), `module/photos/port.FirstPhotos`. Video, blur, screening hand-off, events and the moderation / discovery / swipes / matches / notifications reads are gone. `Providers` gained `Blocks` (safety `IsBlocked`, late-bound) and `Members.Visible`; `Members.OnboardingCompleted` is gone.
- For BP-1.13: tables `profile_videos` and `photo_reviews`; photos columns `moderation_status`, `rejection_reason`, `moderated_at` (defaults keep inserts working); error codes `PHOTOS_MIN`, `VIDEO_INVALID`; file feature `PROFILE_VIDEO` (files enum, core, `module/files/model/constants.go`); `PROFILE_VIDEO_LIMITS` in `packages/core` `profile.constant.ts` (I only set `PHOTO_LIMITS.min` to 0 and cited PHO; web and mobile still read it); `PhotoModerationStatus` enum (chats and safety use it); `PHOTO_CDN_URL` stays; registry row of `photos` stays.
- For others: files port `Upload` has no `Headers`, so `headers` is always omitted (TODO(BP-1.13) in `adapters_photos.go`); safety `SourcePhoto.ModerationStatus` is filled with `"APPROVED"` until BP-1.10; users export `PhotosExport.Video` is always nil (BP-1.8); `usersPhotos` now calls `FirstPhotos` (adapters_users.go, one line); web and mobile photo clients must move to `{ data }`, `ids` and the flat upload (phases 16, 20).
- Tests needed: http `module/photos`: HEIC with GPS stored as clean JPEG; 10th upload `PHOTOS_MAX`; reorder with a missing id `INVALID_ORDER`; `memberPhotos` NOT_FOUND when blocked, suspended or deleted; delete last photo; unit `normalize` rejects an undecodable or too small image.

## Log

- 2026-11-01 todo → in-progress (Nolan)
- 2026-11-01 in-progress → done (Nolan) in 24m: photos is a member gallery: video, blur, screening out; memberPhotos and FirstPhotos added
