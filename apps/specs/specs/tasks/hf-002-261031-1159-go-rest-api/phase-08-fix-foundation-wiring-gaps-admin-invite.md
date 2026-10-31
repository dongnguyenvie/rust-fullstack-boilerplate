---
title: "HF-2.8 Fix: Foundation wiring gaps: admin invite mail is plain text (module/admin/module.go TODO HF-2.4, use the admin-invite template), the appconfig maintenance / force-update gate is not installed on the /v1 group (APP-25, APP-26; appconfig.Module.Gate in internal/app/http.go), component/push Message lacks channelId / priority / ttl / collapseId and Sender has no receipts call (CHA-116, NTF-3)"
id: HF-2.8
kind: phase
plan: HF-2
status: done
area: api
model: sonnet
brainstorm: no
priority: P0
owner: task/hf-2-8
branch: plan/hf-2
blocked_by: [HF-2.3, HF-2.4, HF-2.5, HF-3.1, HF-3.2, HF-3.3, HF-3.4, HF-3.5]
fixes: HF-2.7
specs: []
created: 2026-10-31
updated: "2026-10-31"
order: 8
started: "2026-10-31"
finished: "2026-10-31"
---

# HF-2.8 Fix: Foundation wiring gaps: admin invite mail is plain text (module/admin/module.go TODO HF-2.4, use the admin-invite template), the appconfig maintenance / force-update gate is not installed on the /v1 group (APP-25, APP-26; appconfig.Module.Gate in internal/app/http.go), component/push Message lacks channelId / priority / ttl / collapseId and Sender has no receipts call (CHA-116, NTF-3)

Plan: [HF-2](./plan) · found by [HF-2.7](./phase-07-tests-foundation)

## Bug

- Failing test: pnpm --filter api typecheck
- Expected: <!-- what the spec / test expects -->
- Actual: <!-- what happens instead (error, wrong value) -->

## Files owned

- Modify: <!-- the implementation files the fix touches; not the tests -->

## Steps

1. Reproduce from the failing test above (read it; run only that test if it is quick).
2. Fix the implementation code, never the test; a wrong test goes in *Notes* for HF-2.7.

## Gates

- [ ] <!-- fast checks only (pnpm format, pnpm format:check (code only: markdown is formatted by hand), the typecheck of the app touched; pnpm lint:spec for spec changes, pnpm check:docs for doc changes); HF-2.7 reruns the tests -->

## Notes

- Also (coordinator, after HF-3.5): `.env.example` comment of `GOOGLE_PLAY_PUBSUB_AUDIENCE` must name `/v1/webhooks/google-play`; `latePassports` stays (users needs entitlements first).

- Also (coordinator, after HF-3.4): auth's `noopBanList` / `noopSanctionAppeals` and users'
  `noopBanList` are still no-ops: wire them to `module/moderation/port`; replace the HF-3.4 no-ops
  (`noopSafetyMembers`, `noopSafetyMatches`, `noopConversations`, `noopSwipes`, `noopAccounts`,
  `noopChats`, `noopVerificationFiles`) with users / matches / chats / swipes / files ports; wire
  moderation and safety metric sources and detail sections into admin. The coordinator already
  switched every `noopBlocks` to `sf.Port()` (safety) while merging.

- Also (coordinator, after HF-3.3): PushGate chats / calls parts from `module/chats/port`.

- Also (coordinator, after HF-3.2): one error-extra convention: swipes / discovery / matches put
  REF's extras (`resetsAt`, `retryAfterSeconds`, `action`, `entitlement`) in problem `details`
  entries; switch them to `apperror.WithExtra` like auth / users. PushGate: implement the swipes /
  matches parts (match ended, super like rewound) from `matches.unmatched_at` and the swipes rows.

- Scope (coordinator): this is the integration wiring pass after every API module is merged. Replace
  every no-op in `internal/app/noop.go` whose provider now exists with an adapter onto that
  module's `port` (photos, files, users, profiles, swipes, matches, chats, moderation, safety,
  subscriptions, notifications PushGate, admin MetricSource / UserDetailSection, users ExportSources);
  keep only the no-ops whose provider is truly absent and list them. Owned: `internal/app/**`,
  additive changes to any `module/*/port`, `component/uploadprovider/**`, `component/push/**`,
  `module/admin/module.go` (invite template), `module/appconfig` gate install.

- Also (coordinator, after HF-2.3): users is merged, so wire it where no-ops stand in for it:
  photos `noopOnboarding`, profiles `noopMembers` and `noopPassports`, users' `noopPhotos` (photos
  is merged too). Each adapter maps the consumer's interface onto `module/users/port` /
  `module/photos/port`; remove the no-ops; no behaviour change inside the modules.

- Also (coordinator, after HF-3.1): wire photos to files now that both are merged: replace
  `noopPhotoFiles` (photos needs key, bucket, content type and size from `files` Confirm: extend the
  files port additively) and `noopObjects` (add GetObject / PutObject to `component/uploadprovider`
  and its s3 driver, so the blurred copies are written); wire `photos.Port().Section()` and
  `profiles.Port().Section()` with `admin.WithUserDetailSections`. Owned for this: `module/files/port`,
  `component/uploadprovider/**`, `internal/app/{modules,noop,deps}.go`.

## Log

- 2026-10-31 todo → in-progress (task/hf-2-8)
- 2026-10-31 in-progress → done (task/hf-2-8): Shipped: admin-invite template mail; appconfig gate on /v1; push Message channelId/priority/ttl/collapseId + Sender.Receipts (receipts job disables dead tokens, call/message pushes use them); uploadprovider Get/Put/Copy; files port exposes key/bucket/size; adapters in internal/app/wiring.go replace noopPhotoFiles, noopOnboarding, noopObjects, noopMembers, noopPassports, noopBanList, noopSanctionAppeals, noopPhotos, noopAccounts, noopChats, noopVerificationFiles, noopSwipeGuard and noopMetricSource; safety Members (except Snapshot) wired; admin gets photos/profiles/moderation sections and moderation metrics; swipes/discovery/profiles errors use WithExtra; .env.example audience path. NOT done (needs new ports): PushGate (noopPushGate), safety Matches/Conversations/Swipes/Snapshot (noopSafety*, noopConversations, noopSwipes), adminUserIndex report/flag filters, users ExportSources (no provider yet).
