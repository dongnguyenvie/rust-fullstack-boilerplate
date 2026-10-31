---
title: Boilerplate
description: Product, glossary, the seven business-logic principles as numbered rules, shared constants, and the API module map.
order: 10
---

# Boilerplate

## Product

Boilerplate is a Tinder-style dating app for adults (18+), on iOS, Android and the
web, in English and Vietnamese. A **member** signs in with email OTP, Google or
Apple, builds a profile with 2–9 photos, and sees a deck of **cards** — other
members nearby who fit their filters and whose filters they fit. They **like**,
**pass** or **super like** each card. When two members like each other a
**match** is created and a **conversation** opens; nobody can message anyone they
have not matched with. Members can unmatch, **block** and **report** at any time,
and nobody ever learns about a negative action taken against them. Free members
get a capped number of likes; paid plans are bought through the App Store or
Google Play and unlock unlimited likes, more super likes, rewind, "likes you" and
more. The tiers and their quotas are defined once, in
[SUB-2](/specs/boilerplate/subscriptions#entitlements); one-off Super Like and
Boost packs are sold too ([Consumable packs](/specs/boilerplate/subscriptions#consumable-packs)).

Scope, phases and product decisions: `SUMMARY.md` at the repo root. This spec only
describes **MVP** behaviour unless a rule says "post-MVP".

## Spec map

<!-- spec-map -->

The spec hub builds this table from the `prefixes` and `covers` front-matter of every spec file
in this folder (ENG-541); read raw, `pnpm lint:spec` prints the prefix of each file. Every prefix
that has rule definitions is declared by exactly one file, and `pnpm lint:spec` reads the prefixes
from there only (ENG-92).

Where a rule in a later spec seems to disagree with a principle below, the principle wins
and the spec is the one to fix.

## Spec conventions

- **A new spec file or prefix** carries its own spec-map row in its front-matter, next to
  `title`, `description` and `order`: `prefixes: [NTF, MKT]` (a one-line list of two to four
  capitals; one file per prefix; never the task prefix) and `covers: '…'`. Nothing in this file
  is edited, so parallel spec phases do not conflict here (ENG-541).
- **Stable IDs.** Rule IDs (`P2.3`, `ACC-13`, …) are stable: never renumber or
  reuse one. Tickets and code comments cite rule IDs.
- **Removed or moved rules** keep their row as a stub:
  `| ACC-110 | (withdrawn → ACC-125) |` (or `(withdrawn)` with no successor). A stub
  is permanent: `pnpm lint:spec` fails when an ID that was ever a stub (git history)
  gets rule text again or loses its row (ENG-540).
- **One definition format.** A rule is a table row whose first cell is the ID:
  `| DIS-30 | … |` under a `| Rule | Value |` (or `| ID | Rule |`) header. Field
  tables that need a rule cite a rule row instead of carrying the ID in a later
  column.
- **Numbering.** Older files reserve a block of 10 per section (`ACC-30..39`
  sessions, `ACC-120..` mobile auth screens); others number straight through. A new
  rule takes the next free number in its section's block, or opens a new block
  after the highest ID in the file. A suffix letter (`WEB-12f`) is allowed only for
  an insert that must sit next to an existing rule, in alphabetical order after it.
- **Parallel workers.** Two branches can pick the same next free number. Run
  `pnpm lint:spec` before `scripts/worker-sync.sh`; on a duplicate, the earlier rule
  keeps the ID and the later one takes the next free number (code citations move
  with it).
- **Phase markers.** A file whose rules are MVP says `Phase: 🟢 MVP.` in its intro;
  every post-MVP `##` section opens with exactly `Phase: 🔵 Post-MVP (HF-n).` (the
  task that specced it, ENG-538; sections specced earlier cite their Linear key, `NOL-n`), plus any
  scope note after it. A section without a marker
  has the file's phase. `SUMMARY.md` feature rows link the spec section and are
  updated in the same commit that ships the feature.
- **Formatting.** Spec files are formatted by hand: Prettier skips `*.md` (it splits
  table cells), so `pnpm format:check` says nothing about the spec. The spec's gate
  is `pnpm lint:spec` (ENG-92, ENG-532).
- **Single source for tiers and numbers.** Tier names and quotas are defined once
  (SUB-2, `TIER_QUOTAS`); other rules cite SUB-2 or an entitlement. Shared numbers
  are core exports (see [Shared constants](#shared-constants)).

## Glossary

| Term | Meaning |
|---|---|
| **Member** | A user account of the dating app (not an admin). Has exactly one profile. States: `onboarding`, `active`, `paused`, `hidden`, `suspended`, `banned`, `deleted`. |
| **Admin** | A staff account (moderator or admin role) that signs in to the admin console with email + password + TOTP. Admins are not members and have no profile. |
| **Card** | One member's profile as shown in someone else's discovery deck: photos, first name, age, distance, bio and the other public fields. |
| **Deck** | The ordered list of cards the API returns to a member for swiping. |
| **Swipe** | A member's decision on a card: like, pass or super like. One swipe per ordered pair (swiper → target). |
| **Like** | A positive swipe (swipe right / heart button). Counts against the free like limit. |
| **Pass** | A negative swipe (swipe left / X button). Never revealed to the target. Does not count against the free like limit; the swipe rate limit (SAF-24) still applies. |
| **Super like** | A like that is shown to the target before they swipe (badge on the card, push notification). Has its own daily allowance. |
| **Match** | The relation between two members who have both liked (or super liked) each other. Created exactly once per pair. |
| **Conversation** | The chat thread that belongs to a match. Exists only while the match is active. |
| **Unmatch** | Ending a match. Silent; removes the match and its conversation for both members. |
| **Block** | One member hiding another permanently, in both directions. |
| **Report** | A member flagging another member to moderators, with a reason. Also blocks. |
| **Tier** | A member's plan: `FREE`, `PLUS`, `GOLD` or `PLATINUM` (`SubscriptionTier`). The list and each tier's quotas are defined once in [SUB-2](/specs/boilerplate/subscriptions#entitlements). |
| **Entitlement** | A capability a tier grants, e.g. `UNLIMITED_LIKES`, `REWIND`, `EXTRA_SUPER_LIKES`, `LIKES_YOU` (`PaidFeature` in `@repo/core`, mapped per tier by `TIER_ENTITLEMENTS`; the `entitlements` table holds the plan granted to a member). Granted only by the server after a verified store receipt. |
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
  [Profile](/specs/boilerplate/profile)).
- **P1.5** If a report reason is `underage`, the reported member is hidden from
  discovery immediately until a moderator reviews it.

### P2 — Block beats everything

- **P2.1** A block is symmetric in effect: if A blocked B **or** B blocked A, the
  pair is "blocked".
- **P2.2** A blocked pair never appears in each other's deck, likes-you list,
  match list or conversation list, and cannot open each other's profile (API
  returns `NOT_FOUND`, never `FORBIDDEN`).
- **P2.3** Blocking ends any match between the pair the same way unmatch does
  ([MAT-30](/specs/boilerplate/matching)), in the same transaction as the block.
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
- **P6.3** Auto-widen ([DIS-20](/specs/boilerplate/discovery)) widens only the
  viewer's own filters; it never relaxes the other member's filters.
- **P6.4** Two-way filtering applies to the deck only. Likes-you and super likes
  received are shown even if the liker no longer fits my filters (they already
  chose me), but never across a block.

### P7 — Real money goes through the app stores

- **P7.1** Paid tiers (SUB-2) are sold only as App Store / Google Play
  auto-renewable subscriptions, and packs only as store consumables. The web app
  sells nothing and shows "manage on your phone".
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

Each value is exported once from `packages/core` (`@repo/core`, files
`src/constants/<domain>.constant.ts`, ENG-130); API, web and mobile import it instead of re-declaring the
number. Admin-tunable values live in app config; the number here is the default.
When a value changes, change the core export and this table in the same commit.

| Value | Default | Core export | Rule |
|---|---|---|---|
| Minimum / maximum member age | 18 / 100 | `MIN_MEMBER_AGE`, `MAX_MEMBER_AGE` | P1.1 |
| OTP code length (email and SMS) | 6 digits | `OTP.codeLength` | ACC-3 |
| OTP lifetime | 10 min | `OTP.ttlMinutes` | ACC-4 |
| OTP wrong attempts | 5 | `OTP.maxAttempts` | ACC-6 |
| OTP resend cooldown | 60 s | `OTP.resendCooldownSeconds` | ACC-7 |
| OTP requests | 10 per email per 24 h, 30 per IP per h | `OTP.perEmailPerDay`, `OTP.perIpPerHour` | ACC-9 |
| Access token TTL | 15 min | API config (`internal/config`) | ACC-30 |
| Refresh token TTL | 30 days (sliding) | API config (`internal/config`) | ACC-31 |
| Account purge after deletion | 30 days | API `DELETION_GRACE_DAYS` | ACC-61 |
| Photos per profile | 2 / 9 | `PHOTO_LIMITS.min`, `PHOTO_LIMITS.max` | PRO-20 |
| Max distance | 2–160 km, default 80 | `DISCOVERY_LIMITS.maxDistanceMinKm` / `maxDistanceMaxKm` / `maxDistanceDefaultKm` | PRO-50 |
| Age range filter bounds | 18–80 | `DISCOVERY_LIMITS.ageMin`, `DISCOVERY_LIMITS.ageMax` | PRO-51 |
| Likes, super likes, Boosts per tier | free 50 per rolling 12 h; see SUB-2 | `TIER_QUOTAS` | SUB-2 |
| Like window, anti-bot cap | 12 h; 1,000 likes + super likes per 24 h | `SWIPE_LIMITS` | DIS-30, DIS-33 |
| Deck page size | 10 (max 40) | `DECK_PAGE.default`, `DECK_PAGE.max` | DIS-12 |

## API module map

Every folder in `apps/api/module/`, with what it owns, its spec and the queue lane that carries
its background work (ENG-102, ENG-476): the module declares its lane's jobs and handlers and keeps
the logic they call. Infrastructure outside `module/` is listed first (ENG-470). Spec files are named by feature and modules by noun, so
one spec can cover several modules.

| Module | Owns | Spec | Queue |
|---|---|---|---|
| `component/*` | Cache, pub/sub, queue, rate limiter, token provider, hasher, crypto, upload provider (S3), mailer (OTP and account mail), SMS, push, audit log writer, realtime hub, image processing, observability; each an interface with its drivers (ENG-569) | [Engineering](/specs/boilerplate/engineering#api-structure) | `mail` |
| `common/*`, `middleware/`, `internal/*` | Error contract, cursor pagination, clock, ids, validation, safe fetch; HTTP middlewares (auth, permissions, rate limit); config, `Deps`, wiring and the module list, enums mirrored from core | [Engineering](/specs/boilerplate/engineering#rest-contract-and-pagination) | `housekeeping` (sweeps registered by each module) |
| `auth` | Email and SMS OTP, Google / Apple / Facebook id-token sign-in, identities, sessions, member auth | [Accounts](/specs/boilerplate/accounts) | — |
| `users` | User row, status, consent, delete / restore / purge, underage block, data export, last active, Passport (`users/passport`) | [Accounts](/specs/boilerplate/accounts), [Discovery](/specs/boilerplate/discovery#passport) | `users` |
| `profiles` | Profile fields, lifestyle, prompts, video, Spotify / Instagram, onboarding, discovery settings, pause, text rules | [Profile](/specs/boilerplate/profile) | — |
| `photos` | Profile photos, order, moderation status (uses `files`) | [Profile](/specs/boilerplate/profile#photos) | — |
| `files` | Presign → upload → confirm → claim, 24 h cleanup | [Profile](/specs/boilerplate/profile#photos), [Chat](/specs/boilerplate/chat) | — |
| `discovery` | Deck query, auto-widen, Boost, Top Picks, Explore | [Discovery](/specs/boilerplate/discovery) | `discovery` |
| `swipes` | Like / pass / super like, allowances, rewind | [Discovery](/specs/boilerplate/discovery#swipes) | — |
| `matches` | Match creation, list, likes-you, unmatch, expiring matches | [Matching](/specs/boilerplate/matching) | `matches` |
| `chats` | Conversations, messages, GIFs, voice notes, unsend, icebreakers, read receipts, typing, video calls, retention | [Chat](/specs/boilerplate/chat) | `chats` |
| `realtime` | The member WebSocket `/v1/realtime`: auth, per-member delivery of realtime events over `pubsub` | [Engineering](/specs/boilerplate/engineering#realtime-websocket), [Chat](/specs/boilerplate/chat) | — |
| `safety` | Block, block contacts, report, auto-hide, swipe and message rate limits, like-everyone flag | [Safety](/specs/boilerplate/safety) | — |
| `moderation` | Photo and video screening, report / photo / flag queues and claims, sanctions, member notices, appeals, selfie verification | [Moderation](/specs/boilerplate/moderation) | `moderation` |
| `notifications` | Push tokens, push sending and receipts, per-type preferences, deep links, marketing email (`biz/campaigns.go`, `biz/campaign_send.go`) | [Notifications](/specs/boilerplate/notifications) | `notifications`, `marketing` |
| `subscriptions` | Store receipt verification, store notifications, entitlements, free trial, promo codes, invite rewards, consumable packs | [Subscriptions](/specs/boilerplate/subscriptions) | — |
| `appconfig` | Min app version, maintenance mode, tunable limits | [App settings](/specs/boilerplate/app-settings) | — |
| `support` | Contact support / feedback, screenshot upload | [App settings](/specs/boilerplate/app-settings#support) | `support` |
| `admin` | Admin console API: admin auth (password + TOTP), accounts and roles, user search and detail, audit log, metrics dashboard | [Admin](/specs/boilerplate/admin) | `metrics` |

A module not in this table does not exist: code outside the Boilerplate spec is
not added to the API.
