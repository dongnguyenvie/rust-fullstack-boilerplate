---
title: Heart Flint
description: Product, glossary, the seven business-logic principles as numbered rules, shared constants, and the API module map.
order: 10
---

# Heart Flint

## Product

Heart Flint is a Tinder-style dating app for adults (18+), on iOS, Android and the
web, in English and Vietnamese. A **member** signs in with email OTP, Google or
Apple, builds a profile with 2–9 photos, and sees a deck of **cards** — other
members nearby who fit their filters and whose filters they fit. They **like**,
**pass** or **super like** each card. When two members like each other a
**match** is created and a **conversation** opens; nobody can message anyone they
have not matched with. Members can unmatch, **block** and **report** at any time,
and nobody ever learns about a negative action taken against them. Free members
get a capped number of likes; paid plans (Plus, Gold) are bought through the App
Store or Google Play and unlock unlimited likes, more super likes, rewind and
"likes you".

Scope, phases and product decisions: `SUMMARY.md` at the repo root. This spec only
describes **MVP** behaviour unless a rule says "post-MVP".

## Spec map

| Spec | Rule prefix | Covers |
|---|---|---|
| [Accounts](/specs/heart-flint/accounts) | `ACC` | Sign-in, consent, sessions, recovery, change email, delete account, admin accounts |
| [Profile](/specs/heart-flint/profile) | `PRO` | Onboarding, photos, profile fields, discovery settings, pause, text rules |
| [Discovery](/specs/heart-flint/discovery) | `DIS` | Deck query, exclusions, ordering, auto-widen, like limit, super likes, rewind |
| [Matching](/specs/heart-flint/matching) | `MAT` | Match creation, "It's a match", match list, likes-you, unmatch |
| [Chat](/specs/heart-flint/chat) | `CHA` | Conversations, text and photo messages, realtime, read receipts, typing, unread, closing, rate limits |
| [Notifications](/specs/heart-flint/notifications) | `NTF` | Push for match / message / super like, Expo tokens, deep links, per-type settings, quiet rules |
| [Safety](/specs/heart-flint/safety) | `SAF` | Block, report reasons and evidence, auto-hide, anti-spam, profanity and text-rule scope |
| [Moderation](/specs/heart-flint/moderation) | `MOD` | Photo pipeline and Rekognition thresholds, queues, warn / suspend / ban / restore, ban list, audit log |
| [Subscriptions](/specs/heart-flint/subscriptions) | `SUB` | Free / Plus / Gold / Platinum, Super Like and Boost packs, in-app purchase verification, store notifications, grace / expiry / refund |
| [App settings](/specs/heart-flint/app-settings) | `APP` | EN + VI, legal pages and versions, support, force update, maintenance mode |
| [Admin](/specs/heart-flint/admin) | `ADM` | Admin console screens, RBAC, user search and detail |
| [Web](/specs/heart-flint/web) | `WEB` | Web app parity, swipe by drag and keyboard, public pages, what web does not do |
| [Web shell](/specs/heart-flint/web-shell) | — | `apps/web` route map, layouts, access rules, EN/VI, design tokens |
| [Engineering](/specs/heart-flint/engineering) | `ENG` | Sentry, analytics funnel events, mobile API client |

Where a rule in a later spec seems to disagree with a principle below, the principle wins
and the spec is the one to fix.

Rule IDs (`P2.3`, `ACC-12`, …) are stable: never renumber a rule, append new ones
and mark removed ones `(withdrawn)`. Tickets and code comments cite rule IDs.

## Glossary

| Term | Meaning |
|---|---|
| **Member** | A user account of the dating app (not an admin). Has exactly one profile. States: `onboarding`, `active`, `paused`, `hidden`, `suspended`, `banned`, `deleted`. |
| **Admin** | A staff account (moderator or admin role) that signs in to the admin console with email + password + TOTP. Admins are not members and have no profile. |
| **Card** | One member's profile as shown in someone else's discovery deck: photos, first name, age, distance, bio and the other public fields. |
| **Deck** | The ordered list of cards the API returns to a member for swiping. |
| **Swipe** | A member's decision on a card: like, pass or super like. One swipe per ordered pair (swiper → target). |
| **Like** | A positive swipe (swipe right / heart button). Counts against the free like limit. |
| **Pass** | A negative swipe (swipe left / X button). Never revealed to the target. Unlimited. |
| **Super like** | A like that is shown to the target before they swipe (badge on the card, push notification). Has its own daily allowance. |
| **Match** | The relation between two members who have both liked (or super liked) each other. Created exactly once per pair. |
| **Conversation** | The chat thread that belongs to a match. Exists only while the match is active. |
| **Unmatch** | Ending a match. Silent; removes the match and its conversation for both members. |
| **Block** | One member hiding another permanently, in both directions. |
| **Report** | A member flagging another member to moderators, with a reason. Also blocks. |
| **Entitlement** | A capability granted by a plan: `free`, `plus` or `gold`. Granted only by the server after a verified store receipt. |
| **Likes you** | The list of members who liked or super liked me and whom I have not swiped yet. |
| **Rolling window** | A period measured back from "now", not reset at midnight (e.g. "last 12 h"). |

## Principles

The seven principles from `SUMMARY.md`, each expanded into rules every module must
obey. Where a feature spec gives more detail, it cites the principle rule.

### P1 — 18+ is a hard rule

- **P1.1** A member's age is computed from `birthday` in UTC on the day of the
  check. Age < 18 → onboarding is rejected with error `UNDERAGE`.
- **P1.2** An `UNDERAGE` rejection blocks the identity (email, Google `sub`,
  Apple `sub`) from finishing onboarding for 365 days; the account is deleted
  immediately and no profile is ever visible.
- **P1.3** `birthday` is immutable once the member confirms it in onboarding.
  No member-facing API can change it; only an admin can, and the change is
  written to the audit log.
- **P1.4** Age range filters can never go below 18 (min 18, max 80; see
  [Profile](/specs/heart-flint/profile)).
- **P1.5** If a report reason is `underage`, the reported member is hidden from
  discovery immediately until a moderator reviews it.

### P2 — Block beats everything

- **P2.1** A block is symmetric in effect: if A blocked B **or** B blocked A, the
  pair is "blocked".
- **P2.2** A blocked pair never appears in each other's deck, likes-you list,
  match list or conversation list, and cannot open each other's profile (API
  returns `NOT_FOUND`, never `FORBIDDEN`).
- **P2.3** Blocking ends any match between the pair the same way unmatch does
  ([MAT-30](/specs/heart-flint/matching)), in the same transaction as the block.
- **P2.4** Pending likes and super likes between a blocked pair are ignored: they
  do not count in likes-you and can never create a match.
- **P2.5** Every read path that returns another member (deck, likes-you,
  matches, conversations, profile by id, notifications) applies the block
  filter in the database query, not after pagination.
- **P2.6** A block cannot be undone by the member in MVP.
- **P2.7** A block survives unmatch, pause, and either account's deletion
  within the 30-day purge window.

### P3 — Negative actions are never revealed

- **P3.1** No API, push, email or UI tells a member they were passed, unmatched,
  blocked or reported.
- **P3.2** After an unmatch or block, the other member's client simply stops
  seeing the match/conversation on next fetch; the realtime event sent to them
  is the same generic `matches:removed` used for every removal reason (including
  the other account being deleted or banned), with no reason field.
- **P3.3** A passed or blocked member is indistinguishable, from the target's
  side, from a member who has not swiped yet.
- **P3.4** Errors on paths touching another member use `NOT_FOUND` regardless of
  why (blocked, deleted, banned, paused).
- **P3.5** Report outcomes (warned, suspended, banned) are never shown to the
  reporter or to anyone other than the subject and admins.

### P4 — No match, no messages

- **P4.1** A conversation is created only by match creation, in the same
  transaction, and has exactly the two matched members as participants.
- **P4.2** Sending a message requires an active match between sender and
  recipient; otherwise the API returns `NOT_FOUND`.
- **P4.3** Unmatch, block, ban or deletion of either member ends the match and
  makes the conversation unreadable for both members. Messages are kept for 180
  days for moderation evidence, then purged.
- **P4.4** There is no "message request", no message-before-match, and super
  likes carry no message in MVP.

### P5 — A match needs a mutual like and is created exactly once

- **P5.1** A match exists only if both `A → B` and `B → A` swipes are `like` or
  `super_like`.
- **P5.2** The match table has a unique constraint on the unordered pair
  (`user_low_id`, `user_high_id`, with `user_low_id < user_high_id`).
- **P5.3** Match creation runs in the same transaction as the second swipe; a
  unique violation from a concurrent swipe is caught and treated as "match
  already exists", and both swipers receive the same match.
- **P5.4** Exactly one "new match" push per member per match, even under races.
- **P5.5** Once unmatched, a pair can never match again (both swipes stay
  recorded, so neither appears in the other's deck).

### P6 — Preferences match both ways

- **P6.1** A sees B in discovery only if B fits all of A's filters (distance,
  age, genders) **and** A fits all of B's filters.
- **P6.2** Distance is checked against **each** member's own max distance:
  `distance(A, B) ≤ A.maxDistanceKm` and `≤ B.maxDistanceKm`.
- **P6.3** Auto-widen ([DIS-20](/specs/heart-flint/discovery)) widens only the
  viewer's own filters; it never relaxes the other member's filters.
- **P6.4** Two-way filtering applies to the deck only. Likes-you and super likes
  received are shown even if the liker no longer fits my filters (they already
  chose me), but never across a block.

### P7 — Real money goes through the app stores

- **P7.1** Plus and Gold are sold only as App Store / Google Play
  auto-renewable subscriptions. The web app sells nothing and shows "manage on
  your phone".
- **P7.2** The server grants an entitlement only after verifying a receipt /
  purchase token with Apple or Google, and updates it from store server
  notifications (renewal, expiry, refund, revoke).
- **P7.3** Clients never decide entitlement; every paid feature (unlimited
  likes, rewind, extra super likes, likes-you identities) is enforced by the API.
- **P7.4** Entitlement ends at the store's expiry time; refunds and revocations
  remove it within 5 minutes of the store notification.
- **P7.5** One purchase is bound to one member account; a receipt already bound
  to another account is rejected with `RECEIPT_IN_USE`.

## Shared constants

Mirror these in `packages/core` so API, web and mobile agree. Admin-tunable values
live in app config; the number here is the default.

| Constant | Default | Rule |
|---|---|---|
| `MIN_AGE` | 18 | P1.1 |
| `OTP_LENGTH` | 6 digits | ACC-3 |
| `OTP_TTL` | 10 min | ACC-4 |
| `OTP_MAX_ATTEMPTS` | 5 | ACC-6 |
| `OTP_RESEND_COOLDOWN` | 60 s | ACC-7 |
| `ACCESS_TOKEN_TTL` | 15 min | ACC-30 |
| `REFRESH_TOKEN_TTL` | 30 days (sliding) | ACC-31 |
| `ACCOUNT_PURGE_AFTER` | 30 days | ACC-61 |
| `PHOTOS_MIN` / `PHOTOS_MAX` | 2 / 9 | PRO-20 |
| `MAX_DISTANCE_KM` range | 2–160, default 80 | PRO-50 |
| `AGE_RANGE` bounds | 18–80 | PRO-51 |
| `FREE_LIKES_PER_WINDOW` | 50 per rolling 12 h | DIS-30 |
| `SUPER_LIKES_PER_DAY` | free 1, Plus / Gold 5, Platinum 10 | DIS-40 |
| `DECK_PAGE_SIZE` | 20 | DIS-12 |

## API module map

The API started as st-booking. Every current folder in `apps/api/src/modules/` is
listed below with its fate; the dating domain is written fresh in new modules.
"Keep" = used as-is (rename only). "Adapt" = keep the file structure, strip
booking code, change behaviour per this spec. "Delete" = remove the folder; never
port its logic.

### Existing folders

| Folder | Fate | Notes |
|---|---|---|
| `@core` | Keep / adapt | Keep config, prisma, redis, cache, logger, filters, interceptors, pipes, graphql, crypto, rate-limit, s3, storage, utils. Adapt `guards` + `decorators` to the new JWT session (no Auth0), `email` to send OTP and account emails, `seed` to seed dating demo data, `services/user-auth-cache` to the new user model. |
| `@queue` | Adapt | Keep `core` and `queue.module.ts`. Delete `booking`, `integration`, `outbox`, `payment` queues. New queues: photo moderation, push notifications, account purge, store notifications. |
| `@shared` | Keep / adapt | Keep scalars, validators, utils, pagination dtos. Delete booking enums and dtos. |
| `admin` | Adapt | Keep `admin-audit.service.ts`, `admin-audit-vocabulary.ts` (new vocabulary), `optimistic-concurrency.ts`. Delete `booking-order-event.writer.ts`, `coupon*`, `inventory-assignment.service.ts`. Becomes the admin console API: users, moderation actions, audit log. |
| `api-key` | Delete | Only served the partner API. |
| `auth` | Adapt | Delete Auth0 services. Rewrite for email OTP, Google / Apple id-token verification, JWT access + rotating refresh sessions, admin password login. See [Accounts](/specs/heart-flint/accounts). |
| `availability` | Delete | Booking domain. |
| `booking` | Delete | Booking domain. |
| `contact` | Delete | Enquiry form; replaced by `support`. |
| `files` | Adapt | Keep the presign → upload → confirm → claim flow and the 24 h cleanup. Replace `LISTING_*` features with `PROFILE_PHOTO` and `CHAT_PHOTO`. |
| `integrations` | Delete | Hostaway channel sync. |
| `listing-media` | Delete | Replaced by `photos`. |
| `listings` | Delete | Booking domain. |
| `messaging` | Delete | Email inbox for guests; replaced by `chats` written fresh. |
| `partner-api` | Delete | Cleanover partner API. |
| `payments` | Delete | Stripe. Replaced by `subscriptions` (store receipts only, P7). |
| `role` | Adapt | Admin roles only: `moderator`, `admin`. Members have no roles. |
| `two-factor` | Adapt | Keep TOTP for admin accounts. Delete the email-OTP 2FA helper and the test-helper controller. |

### Dating-domain modules

| Module | Fate | Owns | Spec |
|---|---|---|---|
| `auth` | Adapt (above) | OTP challenges, identities, sessions, admin login | [Accounts](/specs/heart-flint/accounts) |
| `users` | New | User row, status, email, consent records, delete / purge | [Accounts](/specs/heart-flint/accounts) |
| `profiles` | New | Profile fields, onboarding, discovery settings, pause, text rules | [Profile](/specs/heart-flint/profile) |
| `photos` | New | Profile photos, order, moderation status (uses `files`) | [Profile](/specs/heart-flint/profile) |
| `discovery` | New | Deck query, auto-widen | [Discovery](/specs/heart-flint/discovery) |
| `swipes` | New | Like / pass / super like, limits, rewind | [Discovery](/specs/heart-flint/discovery) |
| `matches` | New | Match creation, list, likes-you, unmatch | [Matching](/specs/heart-flint/matching) |
| `chats` | New | Conversations, messages, read receipts, typing, realtime | [Chat](/specs/heart-flint/chat) |
| `safety` | New | Block, report | [Safety](/specs/heart-flint/safety) |
| `moderation` | New | Report queue, photo queue, auto-hide, suspend / ban, ban list | [Moderation](/specs/heart-flint/moderation) |
| `notifications` | New | Push tokens, push sending, per-type preferences, deep links | [Notifications](/specs/heart-flint/notifications) |
| `subscriptions` | New | Store receipt verification, store notifications, entitlements | [Subscriptions](/specs/heart-flint/subscriptions) |
| `app-config` | New | Min app version, maintenance mode, tunable limits | [App settings](/specs/heart-flint/app-settings) |
| `support` | New | Contact support / feedback | [App settings](/specs/heart-flint/app-settings) |
| `admin` | Adapt (above) | Admin console API, audit log | [Admin](/specs/heart-flint/admin) |
