---
title: Matching
description: Match creation on mutual like (exactly once), the "It's a match" payload, match list order, likes-you for free and Gold members, and silent unmatch.
order: 14
depends_on: ['heart-flint/_index', 'heart-flint/discovery']
---

# Matching

Module: `matches` (creation is triggered from `swipes`; the conversation row is
owned by `chats`). Principles: [P2, P3, P4, P5, P7](/specs/heart-flint/_index).

## Match creation

- **MAT-1** When V sends `like` or `super_like` to C, in the same database
  transaction as inserting the swipe, the API checks for a swipe `C → V` with
  action `like` or `super_like`. If it exists and the pair is not blocked, a match
  is created (P5.1, P2.4).
- **MAT-2** The match row stores the pair ordered: `user_low_id < user_high_id`,
  with a unique constraint on `(user_low_id, user_high_id)` (P5.2). It also stores
  `created_at`, `is_super_like`, `unmatched_at`, `unmatched_by` (null for deletion
  and ban), `ended_reason` (`unmatch` | `block` | `deleted` | `banned`) and
  `seen_at` per member (`seen_at` and the conversation row arrive with chats). An
  active match has `unmatched_at is null`; "ended" below means `unmatched_at` is set.
- **MAT-3** The transaction takes a transaction-scoped advisory lock on the pair
  key before checking, and inserts with "on conflict do nothing then select".
  When V and C swipe at the same instant, exactly one match row exists and both
  swipe responses return that same match (P5.3).
- **MAT-4** The conversation for the match is created in the same transaction
  (P4.1), with exactly V and C as participants.
- **MAT-5** Side effects run only after commit, once per match: one
  `match.created` realtime event and one "new match" push to each member, except
  that V (the second swiper) gets the match in the swipe response instead of a
  push (P5.4).
- **MAT-6** A pair that has an ended match can never match again (P5.5); their
  swipes stay, so DIS-3 keeps them apart.

## "It's a match"

- **MAT-10** Payload (swipe response, realtime event and `match(id)` query):
  `matchId`, `conversationId`, `createdAt`, `me: { firstName, mainPhotoUrl }`,
  `other: { userId, firstName, age, mainPhotoUrl }`, `superLike` (true if either
  swipe was a super like).
- **MAT-11** V sees the screen right after the swipe. C sees it on the next
  app foreground or immediately if online (realtime). The screen offers "Send a
  message" (opens the conversation) and "Keep swiping".
- **MAT-12** Each member's `seen_at` is set by `markMatchSeen(matchId)` when the
  screen or the match list shows it. On app open the client shows "It's a match"
  for at most 3 unseen matches, newest first; others just carry the "new" dot in
  the match list.
  API: `matches.seen_by_low_at` / `seen_by_high_at` (null = new); `markMatchSeen(matchId): Boolean`
  is idempotent and keeps the first timestamp; `MatchOutput.isNew` is the viewer's flag;
  `unseenMatches: [MatchOutput!]!` returns the viewer's unseen active matches, newest first (max 50;
  the client replays the first 3). The member who swiped second sees the modal in the swipe
  response, so the match is created already seen for them. Clients mark a match seen when the
  "It's a match" screen closes and when the match profile or its list tile is opened.
- **MAT-13** The push deep-links to `/matches/<matchId>`
  (web) / `match/[matchId]` (mobile, a full-screen modal route), which shows the same
  screen. On mobile `matches/[matchId]` is the match profile (MAT-52).

## Match list

- **MAT-20** The Matches tab has two sections:
  1. **New matches** — active matches where neither member has sent a message,
     ordered by `created_at` descending. Shown as a horizontal row of photos.
  2. **Messages** — active matches with ≥ 1 message, ordered by the latest
     message time descending.
- **MAT-21** Item fields: `matchId`, `conversationId`, other member's `userId`,
  `firstName`, `mainPhotoUrl`, `createdAt`, `isNew` (my `seen_at` is null); in
  Messages also `lastMessage` (≤ 100 characters; a photo reads "📷 Photo"),
  `lastMessageAt`, `unreadCount`.
- **MAT-22** Each section pages by cursor, 30 items per page.
- **MAT-23** Only active matches are listed (`ended_at is null`). A match whose
  other member is `suspended` is hidden while suspended and reappears on restore;
  a `paused` or `hidden` member's matches stay listed (PRO-61).
- **MAT-24** The list never includes a blocked pair (P2.2) and the query applies
  that in the database (P2.5).

## Realtime and events

- **MAT-40** `matchCreated` subscription: the member who liked first receives the
  MAT-10 payload while the app is open. The second swiper gets it in the swipe
  response (`SwipeResult.match`: `id`, `matchId`, `createdAt`, `isSuperLike`,
  `other`).
- **MAT-41** `matchRemoved` subscription: both members receive `{ matchId }` when
  a match ends, so open apps drop it (MAT-31).
- **MAT-42** Domain events after commit, once each: `match.created`
  (`matchId`, pair, `firstSwiperId`, `secondSwiperId`, `isSuperLike`) and
  `match.unmatched` (`matchId`, pair, `endedBy`, `reason`). Notifications, chats and
  analytics listen; nothing in the unmatch path notifies the other member.
- **MAT-43** `user.deleted` and `user.purged` end the member's active matches with
  reason `deleted` (MAT-33). Ended and unmatched pairs are excluded from discovery
  for good (DIS-3, MAT-6).

## Likes you

- **MAT-25** Likes-you for V = members C with a swipe `C → V` of `like` or
  `super_like`, where V has not swiped C, the pair is not blocked, C's status is
  `active`, and no match exists. Two-way filters do not apply (P6.4).
- **MAT-26** Everyone sees the count: exact up to 99, then "99+".
- **MAT-27** `free` and `plus` members see up to 10 tiles, each with a blurred
  image only. The blur is made by the server (≤ 64 px wide, heavy Gaussian blur)
  and the API returns only that image URL — no user id, name, age or original
  photo URL (P7.3). Tapping a tile opens the Gold paywall.
- **MAT-28** `gold` members see the full list as cards (DIS-13 shape), super likes
  first, then newest like first, 20 per page. Like or pass from this list is a
  normal swipe (DIS-25); a like creates the match at once (MAT-1).
- **MAT-44** `likesYou(first, after)` returns `count`, `previews` (free: up to 10
  `{ imageUrl }` tiles, the image is cached in storage under a hash of the photo
  id), `profiles` (Gold: full public profiles with `isSuperLike`, `likedAt`),
  `nextCursor` and `unlocked`. The entitlement is `LIKES_YOU`, read through
  `ENTITLEMENT_SERVICE`. A liker without an approved photo gives a tile with a null
  `imageUrl`.
- **MAT-29** The count and the list update after every swipe, match, block and
  unmatch; the client refetches on tab focus.

## Unmatch

- **MAT-30** Either member can unmatch from the match list or the conversation,
  after a confirm dialog. In one transaction: `ended_at = now`,
  `ended_by = <member>`, `ended_reason = unmatch`; the conversation becomes
  read-only and unreachable for both (P4.3).
- **MAT-31** The match and conversation disappear from both members' lists. The
  other member receives the generic `match.removed` realtime event (no reason, no
  actor) and no push, email or in-app notice (P3.1, P3.2).
- **MAT-32** Unmatch cannot be undone; the pair can never match again (MAT-6).
- **MAT-33** Block runs the same steps with `ended_reason = block` (P2.3); account
  deletion and ban run them with `deleted` / `banned` (ACC-60, ACC-39). The other
  member cannot tell the reasons apart.
- **MAT-34** Ended match rows and their messages are kept for 180 days so a member
  can still report the other person after an unmatch (the safety spec defines
  the "report after unmatch" entry point); then they are purged.

## Mobile client

- **MAT-50** "It's a match" is a full-screen modal over the tabs: my first photo
  (`myPhotos`) and theirs side by side, a one-shot confetti shower, a success haptic,
  a "Super like" badge when `isSuperLike`. It opens from `SwipeResult.match` (Discover
  and likes-you) and from `matchCreated`; each match id is celebrated at most once per
  app session, one screen at a time, the rest queued. "Keep swiping" (or Android back)
  closes it and shows the next queued one; "Send a message" drops the queue and opens
  the conversation (the Chat tab until chats ship). Until `markMatchSeen` exists
  (MAT-12), nothing is replayed on the next app open.
- **MAT-51** Matches tab: "New matches" is a horizontal row led by the likes-you tile
  (count per MAT-26 over the first preview image), then match photos newest first,
  ringed blue for super-like matches; it pages on horizontal scroll. Below it the
  "Messages" section is a placeholder until chats (M3). Pull to refresh, skeleton
  circles while loading, a one-line empty and error state. The list and the count
  refetch silently on every tab focus (MAT-29); `matchCreated` adds to the row and
  `matchRemoved` drops from it live.
- **MAT-52** Tapping a match opens its full profile (`matches/[matchId]`, from the
  list row, else `match(id)`), with "Send a message" and a menu holding Unmatch.
  Unmatch asks to confirm, then calls `unmatch`; on success (or `NOT_FOUND`, already
  ended) the match leaves the list at once, the list refetches and the screen closes.
  Block and report join the menu with safety (M4).
- **MAT-53** Likes you (`matches/likes`): free and Plus members see the count, the
  blurred tiles in a two-column grid and "See who likes you"; any tap opens the Gold
  pitch (the paywall arrives with subscriptions, M5). Gold members see cards (photo,
  name and age, a super-like badge) that page by 20 on scroll; a card opens the full
  profile with pass and like. The card leaves the grid at once; a like that matches
  opens "It's a match"; a failure other than `ALREADY_SWIPED` / `NOT_FOUND` shows a
  message and refetches.

## Error codes

| Code | Rule |
|---|---|
| `NOT_FOUND` | any match id that is ended, foreign or blocked (P3.4) |
| `ENTITLEMENT_REQUIRED` | MAT-28 identities for non-Gold |
