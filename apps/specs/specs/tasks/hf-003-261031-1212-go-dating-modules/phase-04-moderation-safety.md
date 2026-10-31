---
title: "HF-3.4 API Go: moderation and safety"
id: HF-3.4
kind: phase
plan: HF-3
status: done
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
finished: "2026-10-31"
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

- Modules `safety` (7 operations) and `moderation` (19 operations plus the public `submitBanAppeal`), components `screening` and `faceverify` (`stub/` instead of `none/`: it follows MOD-29, plus `rekognition/` on aws-sdk-go-v2). `go.mod` gains `service/rekognition`.
- Ports for others: `moderation/port` (`FindBan`, `IsBanned`, `OfferForUser`, `OfferForBan` for auth's `BanListChecker` / `SanctionAppeals`, which are not merged yet, so there is no auth no-op to remove; `Metrics()` for REPORTS and BANS; `Sections()` "sanctions" and "reports"), `safety/port` (`BlockedAmong` replaces `noopBlocks` in profiles, `DiscoveryExcluded`, `AutoHiddenIDs`, `RaiseFlag`, `SwipeCheck`, `CheckLikeRatio`, `RateLimits`).
- To wire when HF-2.3 / 3.x merge: admin `WithMetricSources(mod.Port().Metrics())` and `WithUserDetailSections(mod.Port().Sections()...)` (not added to the admin line to avoid a conflict); the no-op adapters of `noop.go` (`noopSafetyMembers`, `noopSafetyMatches`, `noopConversations`, `noopSwipes`, `noopAccounts`, `noopChats`, `noopVerificationFiles`, and `Copy` on `noopObjects`), each with its TODO.
- Moderation reads and writes `photos`, `profile_videos`, `profiles`, `profile_prompts`, `reports` and `user_flags` directly in its storage (the photos port has no "set moderation status", the queues close reports in the sanction's transaction); marked TODO in `storage/gorm.go`.
- Audit entries are written after the commit of the decision (the audit writer owns its connection), not in its transaction (MOD-17 deviation); a failed write is logged.
- `submitBanAppeal` single-use token: cache Get then Delete (not an atomic GETDEL); the unique `ban_appeals.action_id` still stops a second appeal.
- A rate-limited swipe needs `resetsAt` in its body: `apperror.RateLimited()` has none, so `safety/port` `SwipeCheck` returns it and the swipes module builds the error.
- The spec files do not list the REST routes; HF-2.8 (docs and spec) should record them.

## Log

- 2026-10-31 todo → in-progress (task/hf-3-4)
- 2026-10-31 in-progress → done (task/hf-3-4): safety (block, report with evidence, auto-hide, flags, contact blocks) and moderation (screening, queues, sanctions, ban list, appeals, selfie verification) with Rekognition and stub providers; no-op adapters for users, matches, chats, swipes, files until merged
