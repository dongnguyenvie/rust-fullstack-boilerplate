---
title: "BP-1.3 Spec: kept modules trimmed, conversation gate and member directory rules"
id: BP-1.3
kind: phase
plan: BP-1
status: done
area: spec
model: opus
brainstorm: no
priority: P0
owner: Nolan
branch: task/bp-1-3
blocked_by: [BP-1.1]
specs: []
created: 2026-11-01
updated: "2026-11-01"
order: 3
started: "2026-11-01"
finished: "2026-11-01"
minutes: 6
---

# BP-1.3 Spec: kept modules trimmed, conversation gate and member directory rules

Plan: [BP-1](./plan)

## Goal

Spec of every kept borderline module matches the decisions in plan BP-1 *Design*: cut rules are withdrawn stubs, new rules for the conversation gate (chats) and the member directory (accounts/users) exist, so API phases cite them.

## Spec

ENG-531, ENG-540, ENG-562.

## Files owned

- Modify: `chat.md`, `moderation.md`, `subscriptions.md`, `safety.md`, the photos spec file, `accounts.md`, `notifications.md`, `admin.md` under `apps/specs/specs/boilerplate/`.
- Not owned: `_index.md`, `engineering.md` (BP-1.2).

## Steps

1. For each file, withdraw rules of cut features as `| XYZ-19 | (withdrawn) |` (calls, voice, GIFs, icebreakers, match-opened conversations, spam classifier; screening, selfie verification; tiers perks, promo, invite, referral, consumables, ledger; contact blocking, offensive-send; blur copies, profile video; birthday, gender, interestedIn, location, underage, passports, dating onboarding steps; dating NTF types; admin metrics/sections of removed modules). Never renumber kept rules.
2. New rules (next free number above the stubs): chats — conversations open through `ConversationGate.CanMessage(from, to)`; default binding allows unless either blocked the other; `POST /v1/conversations {memberId}` opens or returns the 1-1 conversation; refused → `CHAT_NOT_ALLOWED`. Accounts — `GET /v1/members` member directory: ACTIVE members except self and blocked both ways, cursor paged, newest first, fields id, name, first photo url (if any). Subscriptions — one generic `PREMIUM` entitlement from store products mapped in config. Photos — member gallery: own upload / list / delete / reorder, read another member's gallery (not when blocked).
3. Write the chosen IDs in Notes so API phases can cite them.

Always: commit on `task/bp-1-3` as you go (`<area>: <what>`, last line `BP-1.3`), merge `origin/plan/bp-1` (never rebase) before the final gate, push the branch `task/bp-1-3` to origin (never `plan/bp-1` / `master`). Placeholders only, no real tests (owner rule): a test you would write becomes a named skipped stub next to the code (Go `t.Skip("test ticket: <scenario>")`, TS `it.todo("<scenario>")`) and a line under *Tests needed* in Notes.

## Acceptance

- [ ] Every cut rule is a stub; new rules listed in Notes with IDs.

## Gates

- [ ] `pnpm gates:spec`, `pnpm format:check`.

## Notes

New rules (cite these in the API phases):

- **Chats** (BP-1.5): CHA-123 `ConversationGate.CanMessage(ctx, from, to)`, consumer-declared, default binding "allowed unless either blocked"; CHA-124 `createConversation` `POST /v1/conversations {memberId}` opens or returns the 1-1 conversation (self `INVALID_TARGET`, unknown / not active `NOT_FOUND`, refused `CHAT_NOT_ALLOWED`); CHA-125 gate asked on every create, not on send; CHA-126 create rate limit 30/h; CHA-127 "Message" from the directory. Event `conversationClosed` (CHA-13, CHA-25) replaces `matchRemoved`. CHA-1, CHA-122 withdrawn → CHA-124; CHA-48 → CHA-127.
- **Accounts / users** (BP-1.8): ACC-180..183 onboarding name only (`nextStep` NAME / DONE, `INVALID_FIRST_NAME`, `completeOnboarding` → ACTIVE); ACC-190..195 member directory (`members` `GET /v1/members` active except self and blocked both ways, query filter; `{ data, pageInfo }` newest first `created_at` desc / id desc, first 20 max 50; row `{ id, name, photoUrl }`; `member` `GET /v1/members/{memberId}` NOT_FOUND when blocked / not active; demo entry point; Members screen). ACC-74 withdrawn.
- **Subscriptions** (BP-1.7): SUB-48 one generic `PREMIUM` entitlement, store product ids mapped in config (`SUBSCRIPTION_PRODUCTS`), unknown product grants nothing (`UNKNOWN_PRODUCT`, logged); SUB-2 withdrawn → SUB-48. Withdrawn: SUB-1, SUB-3, SUB-22, SUB-27..47.
- **Photos** (BP-1.9): new file `photos.md`, prefix PHO (coordinator decision). PHO-1..12; PHO-9 `memberPhotos` `GET /v1/members/{memberId}/photos` NOT_FOUND when blocked; PHO-12 batched first-photo port for the directory and chat list. Mapping PRO → PHO: PRO-20 → PHO-1 (no minimum); PRO-21 → PHO-2, PHO-4 (imageproc on confirm); PRO-22 → PHO-5, PHO-8; PRO-23 → PHO-7 (no `PHOTOS_MIN`); PRO-24 dropped (screening); PRO-25 → PHO-6, PHO-9; PRO-26, PRO-27, PRO-29 dropped; PRO-28 → PHO-3; PRO-39 → PHO-10. PHO-11 (purge) new.
- **Safety** (BP-1.10): withdrawn SAF-4, SAF-13, SAF-24, SAF-26..28, SAF-30..32, SAF-47..57; block / report / flags / auto-hide kept and reworded (SAF-3 cites the gate).
- **Moderation** (BP-1.6): withdrawn MOD-1..11, MOD-29, MOD-30, MOD-35, MOD-60..75, MOD-91; MOD-39 flags `RATE_LIMITED`, `AUTO_HIDDEN` only.
- **Notifications** (BP-1.11): withdrawn NTF-4, NTF-27; types left: new message, moderation notices, account; only toggle `newMessage`; MKT-8 segment `NO_PHOTOS` → `ONBOARDING_UNFINISHED`.
- **Admin** (BP-1.12): ADM-29 withdrawn (photo queue); `photo:review` permission, `/admin/photos`, SWIPES / MATCHES metrics removed; ADM-9 plan filter `free` / `premium`.

Outside Files owned (for their owners):

- `_index.md` *Spec conventions* "Single source for tiers" still cites SUB-2 and `TIER_QUOTAS` (should be SUB-48 / `PREMIUM`).
- `engineering.md` cites SUB-29 and MOD-67 (withdrawn) and ENG-89 mentions daily likes; `web.md` WEB-67, WEB-70, WEB-71 use deck / match / past-contacts wording (WEB-71 cites SAF-13).
- Code: `packages/core` `PHOTO_LIMITS` (`min: 2`, cites PRO-20), `SubscriptionTier`, `TIER_ENTITLEMENTS`, `TIER_QUOTAS`, `UNDERAGE`, `newMatch` / `superLike` toggles, `NO_PHOTOS`, the `matches` Android channel, the `content:clear` and `photo:review` permissions.

Tests needed (BP-1.23):

- http, `module/chats`: createConversation opens once and returns the same conversation; blocked either way → `CHAT_NOT_ALLOWED`; self → `INVALID_TARGET`; gate rebound to refuse-all refuses.
- http, `module/users`: `GET /v1/members` excludes self, blocked both ways and non-active members, newest first, cursor paging; `GET /v1/members/{id}` NOT_FOUND when blocked.
- unit, `module/subscriptions`: product mapped in config grants `PREMIUM`; unknown product grants nothing.
- http, `module/photos`: HEIC with GPS stored as clean JPEG; 10th upload `PHOTOS_MAX`; reorder missing id `INVALID_ORDER`; `memberPhotos` NOT_FOUND when blocked.

## Log

- 2026-11-01 todo → in-progress (Nolan)
- 2026-11-01 in-progress → done (Nolan) in 6m: kept specs trimmed (stubs), CHA-123..127 gate, ACC-180..195 onboarding + member directory, SUB-48 PREMIUM, photos.md PHO-1..12 with PRO mapping
