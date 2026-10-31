---
title: "HF-3.4 API Go: moderation and safety"
id: HF-3.4
kind: phase
plan: HF-3
status: in-progress
area: api
model: sonnet
brainstorm: no
priority: P0
owner: task/hf-3-4
branch: plan/hf-2
blocked_by: [HF-2.1]
specs: []
created: 2026-10-31
updated: "2026-10-31"
order: 4
started: "2026-10-31"
---

# HF-3.4 API Go: moderation and safety

Plan: [HF-3](./plan)

## Goal

Modules `moderation` and `safety` serve the ban list, warn / suspend / ban / restore, appeals,
photo and video screening, selfie verification, block, report with snapshots, contact blocking and
user flags, and replace auth's ban-list and appeals no-ops.

## Spec

`moderation.md`, `safety.md`. Reference: `REF/src/modules/{moderation,safety}/**`.

## Files owned

- Create: `apps/api/module/{moderation,safety}/**`, `apps/api/component/screening/` (interface +
  `rekognition/` with aws-sdk-go-v2, `none/`), `component/faceverify/` if REF has a provider.
- Modify (append only): `internal/app/modules.go`, `internal/app/noop.go` (remove the auth no-ops),
  `common/apperror/codes.go`, `internal/enum`.

## Steps

1. `moderation`: ban list (`BAN_LIST_SECRET` hashing), member actions, notices, appeals (mail
   `appeal-decided`), screening jobs consuming the photos event (`PHOTO_SCREENING_*`,
   `VIDEO_SCREENING_PROVIDER`), verification (`FACE_VERIFICATION_PROVIDER`,
   `VERIFICATION_AUTO_APPROVE*`), admin queues (reports, photos, flags, verifications, appeals).
2. `safety`: block, report with snapshots, contact blocking (`CONTACT_BLOCK_PEPPER`), flags.
3. Implement auth's `BanListChecker` / `SanctionAppeals`; metric sources; user detail sections.

## Acceptance

- [ ] Every GraphQL operation of both modules has a REST operation; auth no-ops are gone.

## Gates

- [ ] The gates of [HF-2](../hf-002-261031-1159-go-rest-api/plan) *Gates of every API phase* (with the HF-2.6 checks).
      No tests, DB or server.

## Notes

## Log

- 2026-10-31 todo → in-progress (task/hf-3-4)
