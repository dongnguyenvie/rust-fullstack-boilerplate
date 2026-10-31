---
title: "HF-3.1 API Go: profiles and photos"
id: HF-3.1
kind: phase
plan: HF-3
status: done
area: api
model: opus
brainstorm: yes
priority: P0
owner: task/hf-3-1
branch: plan/hf-2
blocked_by: [HF-2.1]
specs: []
created: 2026-10-31
updated: "2026-10-31"
order: 1
started: "2026-10-31"
finished: "2026-10-31"
---

# HF-3.1 API Go: profiles and photos

Plan: [HF-3](./plan)

## Goal

Modules `profiles` and `photos` serve every operation of `profile.md` (profile, prompts, interests,
badges, profile card, music) and the photo / video rules, with the `imageproc` driver chosen here.

## Spec

`profile.md`; photo and video rules in `profile.md` / `moderation.md` (screening hand-off). Reference:
`REF/src/modules/{profiles,photos}/**`.

## Brainstorm

Before code: the `component/imageproc` driver. Options: (a) govips (libvips, cgo; HEIC, fast, needs
libvips in dev and in the Docker image), (b) pure Go (`image`, `x/image`, `disintegration/imaging`)
plus a HEIC decoder (`jdeng/goheif`, cgo-free?), (c) a sidecar. Pick one, write the trade-off in
*Notes*, keep the interface so the other can be added later.

Options for `component/imageproc`:

1. **govips (libvips, cgo).** Fastest, streams large images, HEIC through libheif, one library for
   decode / resize / blur / encode. Cost: cgo and libvips (+ libheif) on every dev machine, CI runner
   and the Docker image; `go build ./...` (the typecheck gate) fails where libvips is missing (it is
   not installed here), and cross-compiling stops being free.
2. **Pure Go (chosen).** `disintegration/imaging` (EXIF orientation, resize, blur) over the stdlib
   decoders, `gen2brain/webp` (WebP decode and encode) and `gen2brain/heic` (libheif + libde265
   compiled to WASM, run by wazero: no cgo, no system library). Slower than libvips (a 12 MP photo
   decodes in roughly 100–300 ms, HEIC more) and the whole image sits in memory, but the work runs in
   queue jobs and on demand for 48 px blurs, so latency does not reach a request path; nothing changes
   in Docker or dev setup and `go build` works everywhere. `jdeng/goheif` was rejected: it bundles
   libde265 as cgo, which brings back the toolchain cost of option 1.
3. **Sidecar (imgproxy / thumbor).** No image code in the API and very fast, but one more service in
   dev, CI and prod, an HTTP hop with its own auth, and HEIC → JPEG of an original we keep in our
   bucket becomes a round trip through it. Too much moving infrastructure for three operations.

Choice: option 2 as `component/imageproc/goimage`, behind the unchanged `imageproc.Processor`
interface, so a `vips` driver can be added later as a sibling package and picked in
`internal/app/deps.go` without touching the photos module.

## Files owned

- Create: `apps/api/module/{profiles,photos}/**`, `apps/api/component/imageproc/<driver>/`.
- Modify (append only): `internal/app/modules.go`, `internal/app/noop.go`, `common/apperror/codes.go`,
  `internal/enum`, `apps/api/go.mod` / `go.sum`, `docker-compose.dev.yml` or Dockerfile only if the
  driver needs a system library (note it).

## Steps

1. Brainstorm, then the driver.
2. `photos`: upload through `files` presign + confirm, positions 2–9 rules, HEIC→JPEG, metadata strip,
   blurred copies, profile video, reorder, delete; screening hand-off as a published event / queue
   job consumed by moderation (HF-3.4).
3. `profiles`: own profile read / update, prompts, interests, profile card for others (privacy and
   block checks through consumer-declared interfaces), Spotify (`SPOTIFY_*`) if present in REF.
4. Admin operations of these modules; `MetricSource` / `UserDetailSection` providers; replace the
   users-side photo no-op of HF-2.3 if one exists.

## Acceptance

- [x] Every GraphQL operation of `profiles` and `photos` has a REST operation (same `operationId`).

## Gates

- [x] The gates of [HF-2](../hf-002-261031-1159-go-rest-api/plan) *Gates of every API phase* (with the HF-2.6 checks).
      No tests, DB or server.

## Notes

- Driver: `component/imageproc/goimage` (pure Go, see *Brainstorm*), wired in `internal/app/deps.go`
  (two lines outside *Files owned*: it replaces the `noopImages` of HF-2.1, whose TODO named this
  ticket). No system library, so no Docker or dev-compose change. New deps: `disintegration/imaging`,
  `gen2brain/heic`, `gen2brain/webp` (wazero), `lib/pq` (text[] columns, as HF-2.3 uses),
  `golang.org/x/text` (NFC / NFKC of the text rules).
- Operations: 22 member operations with the NestJS operation names. Photos `/v1/photos…`, video
  `/v1/profile-video…`, profile `/v1/profile…`, `/v1/discovery-settings`, `/v1/profiles/{userId}`,
  Spotify `/v1/connected-accounts…`; the OAuth callback is a Gin route
  `/v1/oauth/spotify/callback` (`SPOTIFY_REDIRECT_URI` must point there). `updateProfile` is
  `PATCH` with `RawBody` so an omitted field is left alone and `null` clears it.
- Events: `photos.photoUploaded` / `photos.videoUploaded` published on pubsub (payloads in
  `module/photos/model/events.go`, re-exported from `port`) for moderation (HF-3.4). The photos port
  also gives moderation `NormalizeOriginal` (HEIC → JPEG, orientation, metadata strip),
  `RemoveRejected`, `RemoveRejectedVideo`, `CompactPositions`; matches / discovery get
  `BlurPreview` (MAT-27); profiles' port gives `PublicProfiles` (batch) to discovery, matches, chats.
- Profiles listens to `users.onboarded` (default discovery settings) and `users.purged` (ACC-61); the
  topic strings sit in `module/profiles/model/events.go` until users' port re-exports them
  (`TODO(HF-2.3)`). The listeners start from `Jobs()` (no start hook in `internal/app` yet), so with a
  shared pub/sub driver both `cmd/api --worker=false` and `cmd/worker` would hear them (idempotent).
  Spotify refresh: job `housekeeping.profiles-spotify-refresh`, schedule `0 4 * * *` (the NestJS
  lane and cron).
- No-op adapters added to `internal/app/noop.go` (ENG-570): photos `Files` (HF-2.4), `Members`
  onboarding check (HF-2.3, answers "not onboarded" so the 2-photo minimum is off), `Objects`
  get / put (HF-2.4: `uploadprovider` has no GetObject / PutObject, so the blur stays null until it
  does); profiles `Members` (HF-2.3: answers "no member", so profile operations return NOT_FOUND
  until users is merged), `Passports` (HF-2.3), `BlockChecker` (HF-3.4), `Entitlements` (HF-3.5).
  Photos `Files` needs key, bucket, content type and size from `Confirm`, more than the HF-2.4
  draft port returns.
- Cross-module writes are no longer one transaction: pause / resume move the member's status through
  `Members.TransitionStatus` and then stamp `profiles.paused_at`; `files.Attach` / `Release` run
  outside the photo lock's transaction (release after commit, logged on failure).
- Admin: no staff operation exists for these modules in NestJS (photo review is moderation's).
  `photos.Port().Section()` (`photos`) and `profiles.Port().Section()` (`profile`: fields, prompts,
  discovery) match admin's `UserDetailSection`; wire them with `admin.WithUserDetailSections` when
  HF-2.5 merges. No `MetricSource`: no dashboard metric is a profiles / photos count. No users-side
  photo no-op existed to replace.
- The contact-info rules (PRO-70..74) are ported into `module/profiles/biz/text.go` (RE2 has no
  lookahead, so two checks run in code). Chats (HF-3.3) needs the same rules: move it to
  `common/validate` then.
- `pnpm gen` targets are still NestJS-only, so the modules were written by hand (ENG-510 waived).
- Core limits and catalogs (PHOTO_LIMITS, PROFILE_LIMITS, INTERESTS, PROFILE_PROMPTS, …) are copied
  into the modules' `model/constants.go`; `check:enums` does not cover constants.

## Log

- 2026-10-31 todo → in-progress (task/hf-3-1)
- 2026-10-31 in-progress → done (task/hf-3-1): profiles + photos modules (22 REST ops, same operationIds), pure-Go imageproc driver goimage, photo/video events for moderation, no-ops for files/users/safety/subscriptions
