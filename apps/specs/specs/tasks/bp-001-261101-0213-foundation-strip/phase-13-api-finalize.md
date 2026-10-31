---
title: "BP-1.13 API: new baseline, error codes, enums, registry, contract"
id: BP-1.13
kind: phase
plan: BP-1
status: done
area: api
model: opus
brainstorm: no
priority: P0
owner: Nolan
branch: task/bp-1-13
blocked_by: [BP-1.5, BP-1.6, BP-1.7, BP-1.8, BP-1.9, BP-1.10, BP-1.11, BP-1.12]
specs: []
created: 2026-11-01
updated: "2026-11-01"
order: 13
started: "2026-11-01"
minutes: 19
finished: "2026-11-01"
---

# BP-1.13 API: new baseline, error codes, enums, registry, contract

Plan: [BP-1](./plan)

## Goal

The shared API files match the stripped modules: one new baseline, error codes, enums mirrored in `@repo/core`, users registry, `openapi.yaml`; every API gate green (§3.6 steps 6–9, §3.7, §3.8 step 1).

## Spec

ENG-400, ENG-401, ENG-563, ENG-565, ENG-566, ENG-574; pitfalls 6, 11.

## Files owned

- Modify: `apps/api/migrations/20261031120000_baseline.sql` (edit in place, once), `common/apperror/codes.go`, `packages/core/src/{enums,constants}` (error-code, analytics-event, rbac, member, file-media trims), `module/users/registry.go`, `apps/api/openapi.yaml`, `internal/testutil`, code comments citing removed prefixes.
- Not owned: web/mobile code.

## Steps

1. Merge `origin/plan/bp-1`; collect every Notes list of BP-1.4..1.12.
2. Baseline per §3.7 (drop removed tables, dating `users` columns, CHECKs; rewrite header; ENG-401 list).
3. Codes + `@repo/core` together (`check:enums`).
4. Registry rows; `pnpm --filter api openapi`.
5. `pnpm check:strip --group prefixes apps/api packages` → fix citations.
6. `pnpm --filter api test` ONCE only to fix tests broken by stripped wiring/values (ENG-563); kept-behaviour failures go to Notes for BP-1.23.
7. `pnpm generate`.

Always: commit on `task/bp-1-13` as you go (`<area>: <what>`, last line `BP-1.13`), merge `origin/plan/bp-1` (never rebase) before the final gate, push the branch `task/bp-1-13` to origin (never `plan/bp-1` / `master`). Placeholders only, no real tests (owner rule): a test you would write becomes a named skipped stub next to the code (Go `t.Skip("test ticket: <scenario>")`, TS `it.todo("<scenario>")`) and a line under *Tests needed* in Notes.

## Acceptance

- [ ] `pnpm check:go` green; `pnpm check:strip apps/api packages` clean; `db:migrate` + `seed` on an empty DB (test stack) OK.

## Gates

- [ ] `pnpm gates:api`, `pnpm gates:core`, `pnpm format:check`. Client gates stay red (ENG-564).

## Notes

- From BP-1.3: packages/core leftovers listed in BP-1.3 Notes (phase-03-spec-kept.md). (from BP-1.3)
- From BP-1.6: go mod tidy (rekognition likely unused); enums FileFeatureTypeVerificationSelfie, ReportResolutionClearContent, ModerationPriority, PermissionKeyContentClear/PhotoReview, NotificationTypeVerificationDecided + core mirrors; dead code ph.ModerationReads(), ChatPhotos port methods, platform.Deps image/upload use (see BP-1.6 Notes). (from BP-1.6)
- Leftover TODO(BP-1.11) shims now unused by notifications: chats/port/port.go (lines ~21, ~58), chats/port/events.go (~10), moderation/port/port.go VerificationOutcome + TopicVerificationDecided: delete them if nothing references them (grep TODO(BP-1. after all merges; none may remain). (from BP-1.11)
- Coordinator: plan/bp-1 now holds 8 parallel API merges that were gated separately. FIRST run pnpm gates:api on the merged state and fix any cross-merge breakage. Then: every 'For BP-1.13' list in the Notes of phases 1.4-1.12 (read them all), grep 'TODO(BP-1.' must end at 0, go mod tidy. The test stack (apps/api/scripts/test-stack.sh up / down) may run on this machine for the empty-DB migrate + seed check; stop it at the end.
- Shipped (BP-1.13): new baseline for the kept modules (the 2 later migrations apply on top; migrate, seed and goose reset verified on an empty DB with the test stack, stopped afterwards); error codes, `internal/enum` and `@repo/core` enums/constants trimmed to the kept modules (check:enums 46 enums / 98 codes); registry 37/37; dead port shims removed, `TODO(BP-1.` at 0; go mod tidy (rekognition, livekit out); files feature types and caps (no video/voice/selfie); presign `Headers` passed through to photos (PHO-3); huma enum tags fixed; PRO/DIS/MAT citations rewritten (prefixes 0, names 0); dead Spotify, chat (offensive text, GIPHY, LiveKit), users location and CONTACT_BLOCK_PEPPER config + env removed (ENG-74/75/77 updated); data export README and mail copy without profile/matches/swipes; `cmd/seed/demo.go` slimmed to names + gallery photos.
- check:migrations is red on plan/bp-1 for the in-place baseline edit (plan decision, coordinator answer A); green once the plan PR merges.
- Blocked, left for a split: demo-member removal (ENG-404) across ~20 files: users `IsDemo` / `MatchesReads` port (only DemoMembers uses it) / storage `NOT is_demo` filters / member_metrics / admin_directory, moderation day_counts + `DemoMembers` dep, subscriptions metrics + providers, chats admin_counts, notifications send_campaign, admin user detail + port, `internal/app` modules.go + adapters_subscriptions.go, the `is_demo` column in the baseline, config Seed fields + `.env.example` SEED_DEMO*, `apps/api/README.md`, `package.json` seed:demo, and `cmd/seed` (BP-1.21). Best done with BP-1.21 so the seed and the column go together. These are the remaining `check:strip apps/api packages` terms hits (~85), plus stale test files below.
- Stale tests (BP-1.23): `internal/app/hardening_http_test.go` promo codes (SUB-28), `http_test.go` swipe text, `newMatch` preference, gender/interestedIn PATCH, `members_http_test.go` birthday/gender columns. They hit the terms group too.
- Not done: chats member summary `photoUrl` (chat.md API) needs a photos provider for chats (photos port FirstPhotos); see the note in `chats/biz/conversation_view.go`.
- Spec drift for BP-1.22 / spec owner: engineering.md analytics rows (match_created, first_like, swipe_made, deck_viewed, profile_opened; ENG-15/17/34, acceptance 3) still describe removed events; users first_name social-handle check vs withdrawn SAF-30..32 and core `text-rules.ts`.
- `scripts/strip-terms.mjs` ALLOW: `underage` in safety/moderation (SAF-16, SAF-35, MOD-18, MOD-22, MOD-80, kept in safety.md), `packages/repo-skills/IMPROVEMENTS.md` (history).
- Client gates red (ENG-564): web and mobile still call removed operations (BP-1.14+).
- *Tests needed*: baseline migrate + down on an empty DB; data export README contents; files feature caps and accepted types; presign headers passthrough to photos; conversations pair check; config production-required list without CONTACT_BLOCK_PEPPER.

## Log

- 2026-11-01 todo → in-progress (Nolan)
- 2026-11-01 in-progress → blocked (Nolan): demo-member removal (ENG-404, ~20 files + is_demo column, with BP-1.21) and stale tests left; see Notes
- 2026-11-01 blocked → done (Nolan): coordinator: shipped all but demo-member removal (split to BP-1.24) and chats photoUrl (split to BP-1.25); stale tests go to BP-1.23
