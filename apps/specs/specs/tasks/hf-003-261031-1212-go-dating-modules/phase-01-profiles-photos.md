---
title: "HF-3.1 API Go: profiles and photos"
id: HF-3.1
kind: phase
plan: HF-3
status: in-progress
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

- [ ] Every GraphQL operation of `profiles` and `photos` has a REST operation (same `operationId`).

## Gates

- [ ] The gates of [HF-2](../hf-002-261031-1159-go-rest-api/plan) *Gates of every API phase* (with the HF-2.6 checks).
      No tests, DB or server.

## Notes

## Log

- 2026-10-31 todo → in-progress (task/hf-3-1)
