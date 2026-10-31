---
title: Matching
description: Match creation on mutual like (exactly once), the "It's a match" payload, match list order, likes-you for free and Gold members, silent unmatch and expiring matches.
order: 14
depends_on: ['heart-flint/_index', 'heart-flint/discovery']
prefixes: [MAT]
covers: 'Match creation, "It''s a match", match list, likes-you, unmatch, expiring matches'
---

# Matching

Module: `matches` (creation is triggered from `swipes`; the conversation row is
owned by `chats`). Principles: [P2, P3, P4, P5, P7](/specs/heart-flint/_index). Phase: 🟢 MVP.

## Match creation

| ID | Rule |
|---|---|
| MAT-1 | When V sends `like` or `super_like` to C, in the same database transaction as inserting the swipe, the API checks for a swipe `C → V` with action `like` or `super_like`. If it exists and the pair is not blocked, a match is created (P5.1, P2.4). |
| MAT-2 | The match row stores the pair ordered: `user_low_id < user_high_id`, with a unique constraint on `(user_low_id, user_high_id)` (P5.2). It also stores `created_at`, `is_super_like`, `unmatched_at`, `unmatched_by_id` (null for deletion and ban), `ended_reason` (`unmatch` \| `block` \| `deleted` \| `banned` \| `expired`) and `seen_at` per member (`seen_at` and the conversation row arrive with chats). An active match has `unmatched_at is null`; "ended" below means `unmatched_at` is set. |
| MAT-3 | The transaction takes a transaction-scoped advisory lock on the pair key before checking, and inserts with "on conflict do nothing then select". When V and C swipe at the same instant, exactly one match row exists and both swipe responses return that same match (P5.3). |
| MAT-4 | The conversation for the match is created in the same transaction (P4.1), with exactly V and C as participants. |
| MAT-5 | Side effects run only after commit, once per match: one `matches:created` realtime event and one "new match" push to each member, except that V (the second swiper) gets the match in the swipe response instead of a push (P5.4). |
| MAT-6 | A pair that has an ended match can never match again (P5.5); their swipes stay, so DIS-3 keeps them apart. |

## "It's a match"

| ID | Rule |
|---|---|
| MAT-10 | Payload (swipe response, realtime event and `match(id)` query): `matchId`, `conversationId`, `createdAt`, `me: { firstName, mainPhotoUrl }`, `other: { userId, firstName, age, mainPhotoUrl }`, `superLike` (true if either swipe was a super like). |
| MAT-11 | V sees the screen right after the swipe. C sees it on the next app foreground or immediately if online (realtime). The screen offers "Send a message" (opens the conversation) and "Keep swiping". |
| MAT-12 | Each member's `seen_at` is set by `markMatchSeen(matchId)` when the screen or the match list shows it. On app open the client shows "It's a match" for at most 3 unseen matches, newest first; others just carry the "new" dot in the match list. API: `matches.seen_by_low_at` / `seen_by_high_at` (null = new); `markMatchSeen(input: { matchId }): { ok }` is idempotent and keeps the first timestamp; `Match.isNew` is the viewer's flag; `unseenMatches: { matches }` returns the viewer's unseen active matches, newest first (max 50; the client replays the first 3). The member who swiped second sees the modal in the swipe response, so the match is created already seen for them. Clients mark a match seen when the "It's a match" screen closes and when the match profile or its list tile is opened. |
| MAT-13 | The push deep-links to `/matches/<matchId>` (web) / `match/[matchId]` (mobile, a full-screen modal route), which shows the same screen. On mobile `matches/[matchId]` is the match profile (MAT-52). |

## Match list

| ID | Rule |
|---|---|
| MAT-20 | The Matches tab has two sections:<br>1. **New matches** — active matches where neither member has sent a message, ordered by `created_at` descending. Shown as a horizontal row of photos.<br>2. **Messages** — active matches with ≥ 1 message, ordered by the latest message time descending. Mobile look (Ember & Plum, mockup section 05): a "Matches" title with a round Safety Center button (`/safety`); new matches as 66 px photos with a rose countdown ring (MAT-67), led by the gold likes-you tile; conversation rows with a green dot for a recently active member and a brand-gradient unread badge. The Matches tab icon carries a rose badge with the number of new matches the app knows of (`isNew`), the Chat tab the unread count (CHA-20). "It's a match" (MAT-11) is a plum-to-rose gradient with "You and {name}", the overlapping photos, a gradient "Send a message" and an outlined "Keep swiping". |
| MAT-21 | Item fields: `matchId`, `conversationId`, other member's `userId`, `firstName`, `mainPhotoUrl`, `createdAt`, `isNew` (my `seen_at` is null); in Messages also `lastMessage` (≤ 100 characters; a photo reads "📷 Photo"), `lastMessageAt`, `unreadCount`. |
| MAT-22 | Each section pages by cursor, 30 items per page. |
| MAT-23 | Only active matches are listed (`ended_at is null`). A match whose other member is `suspended` is hidden while suspended and reappears on restore; a `paused` or `hidden` member's matches stay listed (PRO-61). |
| MAT-24 | The list never includes a blocked pair (P2.2) and the query applies that in the database (P2.5). |

## Realtime and events

| ID | Rule |
|---|---|
| MAT-40 | `matchCreated` realtime event: the member who liked first receives the MAT-10 payload while the app is open. The second swiper gets it in the swipe response (`SwipeOutput.match`: `id`, `matchId`, `createdAt`, `isSuperLike`, `other`). |
| MAT-41 | `matchRemoved` realtime event: both members receive `{ matchId }` when a match ends, so open apps drop it (MAT-31). |
| MAT-42 | Domain events after commit, once each: `matches.created` (`matchId`, pair, `firstSwiperId`, `secondSwiperId`, `isSuperLike`) and `matches.unmatched` (`matchId`, pair, `endedBy`, `reason`). Notifications, chats and analytics listen; nothing in the unmatch path notifies the other member. |
| MAT-43 | `users.deleted` and `users.purged` end the member's active matches with reason `deleted` (MAT-33). Ended and unmatched pairs are excluded from discovery for good (DIS-3, MAT-6). |

## Likes you

| ID | Rule |
|---|---|
| MAT-25 | Likes-you for V = members C with a swipe `C → V` of `like` or `super_like`, where V has not swiped C, the pair is not blocked, C's status is `active`, and no match exists. Two-way filters do not apply (P6.4). |
| MAT-26 | Everyone sees the count: exact up to 99, then "99+". |
| MAT-27 | `free` and `plus` members see up to 10 tiles, each with a blurred image only. The blur is made by the server (≤ 64 px wide, heavy Gaussian blur) and the API returns only that image URL — no user id, name, age or original photo URL (P7.3). Tapping a tile opens the Gold paywall. |
| MAT-28 | `gold` members see the full list as cards (DIS-13 shape), super likes first, then likes from Platinum members (SUB-39), then newest like first, 20 per page. Like or pass from this list is a normal swipe (DIS-25); a like creates the match at once (MAT-1). |
| MAT-44 | `likesYou(input: { first, after })` returns `count`, `previews` (free: up to 10 `{ imageUrl }` tiles, the image is cached in storage under a hash of the photo id), `profiles` (Gold: full public profiles with `isSuperLike`, `likedAt`), `pageInfo` and `unlocked`. The entitlement is `LIKES_YOU`, read through the entitlements interface matches declares (ENG-473). A liker without an approved photo gives a tile with a null `imageUrl`. |
| MAT-29 | The count and the list update after every swipe, match, block and unmatch; the client refetches on tab focus. |

## Unmatch

| ID | Rule |
|---|---|
| MAT-30 | Either member can unmatch from the match list or the conversation, after a confirm dialog. In one transaction: `ended_at = now`, `ended_by = <member>`, `ended_reason = unmatch`; the conversation becomes read-only and unreachable for both (P4.3). |
| MAT-31 | The match and conversation disappear from both members' lists. The other member receives the generic `matches:removed` realtime event (no reason, no actor) and no push, email or in-app notice (P3.1, P3.2). |
| MAT-32 | Unmatch cannot be undone; the pair can never match again (MAT-6). |
| MAT-33 | Block runs the same steps with `ended_reason = block` (P2.3); account deletion and ban run them with `deleted` / `banned` (ACC-60, ACC-39). The other member cannot tell the reasons apart. |
| MAT-34 | Ended match rows and their messages are kept for 180 days so a member can still report the other person after an unmatch (the safety spec defines the "report after unmatch" entry point); then they are purged. |

## Expiring matches

Phase: 🔵 Post-MVP (NOL-76). A new match has to be used: if nobody writes within the window,
it ends quietly, like an unmatch nobody chose.

| ID | Rule |
|---|---|
| MAT-60 | Window: a match created after this feature ships stores `expires_at = created_at + 48 hours`. Matches created before it have `expires_at` null and never expire. |
| MAT-61 | Either member may write first (no gender rule). The first message that becomes visible to the recipient (`chats.messageSent`; a chat photo counts once approved) sets `expires_at` to null for good; a match with messages never expires. |
| MAT-62 | At `expires_at` a delayed job (`matches.expire`, lane `matches`) ends the match through the unmatch path (MAT-30, MAT-31) with `ended_reason = expired` and `unmatched_by_id` null: the conversation closes, both apps get the generic `matchRemoved`, and nobody gets a push, email or notice. The job re-reads the row: it does nothing if the match already ended, if `expires_at` moved later (an extend schedules its own job) or became null, or if the conversation already has a message (then it clears `expires_at`). An hourly sweep ends any due match a lost job missed. |
| MAT-63 | An expired pair is like any ended pair (MAT-6): they never match again and never meet in discovery again (DIS-3). |
| MAT-64 | Extend: `extendMatch(input: { matchId })` adds 24 hours to `expires_at`. Free, either member, **once per match** (`extended_at`, `extended_by` are stored). Fails with `NOT_FOUND` for an ended or foreign match, `EXTEND_NOT_ALLOWED` when the match has no `expires_at` (it has messages, or predates MAT-60), was already extended, or `expires_at` has passed. Returns the updated match (`{ match }`). The other member sees the new time on the next list fetch. |
| MAT-65 | Reminder: 3 hours before `expires_at` both members get a `match_expiring` push (see [Notifications](/specs/heart-flint/notifications)), once per expiry time; an extend schedules a new reminder for the new time. It is skipped at send time when the match ended, has a message, or its `expires_at` changed, and it follows the member's `newMatch` toggle (NTF-13) and the quiet rules. |
| MAT-66 | API: `Match.expiresAt: DateTime` (null = never expires) and `Match.canExtend: Boolean` (MAT-64 would succeed now); the swipe response's `SwipeMatch` carries the same `expiresAt` and `canExtend`, so the ring shows at once without refetching the match list. Events: `matches.created` carries `expiresAt`; `extendMatch` emits `matches.extended` (`matchId`, pair, `extendedBy`, `expiresAt`). |
| MAT-67 | Clients, mobile and web, in "New matches": each photo with `expiresAt` has a countdown ring (the arc is the time left out of 48 hours, or 72 after an extend) and, under 6 hours left, an "Expires soon" label instead of the name. The match profile shows "Expires in {time}" and, when `canExtend`, an "Extend 24 h" button; after a success the list refetches. A match that expires while on screen leaves through `matchRemoved` like an unmatch. The "Messages" section never shows a countdown. Clients treat a match as extended when `expiresAt - createdAt` exceeds 48 hours. The ring replaces the photo border (super-like colour kept) and turns to the warning colour with "Expires soon"; times read "1d 3h", "5h 20m" or "12m", rounded up. The countdown runs on the device clock and ticks once a minute; the server's `expires_at` is what counts. A match from the member's own swipe takes `expiresAt` and `canExtend` from `SwipeMatch` (MAT-66), so mobile shows the ring in "New matches" as soon as "It's a match" closes; the web refetches its lists on every new match (WEB-52), which carries the same fields. |

## Mobile client

| ID | Rule |
|---|---|
| MAT-50 | "It's a match" is a full-screen modal over the tabs: my first photo (`myPhotos`) and theirs side by side, a one-shot confetti shower, a success haptic, a "Super like" badge when `isSuperLike`. It opens from `SwipeOutput.match` (Discover and likes-you) and from `matchCreated`; each match id is celebrated at most once per app session, one screen at a time, the rest queued. "Keep swiping" (or Android back) closes it and shows the next queued one; "Send a message" drops the queue and opens the conversation (the Chat tab until chats ship). Until `markMatchSeen` exists (MAT-12), nothing is replayed on the next app open. |
| MAT-51 | Matches tab: "New matches" is a horizontal row led by the likes-you tile (count per MAT-26 over the first preview image), then match photos newest first, ringed blue for super-like matches; it pages on horizontal scroll. Below it the "Messages" section is a placeholder until chats (M3). Pull to refresh, skeleton circles while loading, a one-line empty and error state. The list and the count refetch silently on every tab focus (MAT-29); `matchCreated` adds to the row and `matchRemoved` drops from it live. |
| MAT-52 | Tapping a match opens its full profile (`matches/[matchId]`, from the list row, else `match(id)`), with "Send a message" and a menu holding Unmatch. Unmatch asks to confirm, then calls `unmatch`; on success (or `NOT_FOUND`, already ended) the match leaves the list at once, the list refetches and the screen closes. Block and report join the menu with safety (M4). |
| MAT-53 | Likes you (`matches/likes`): free and Plus members see the count, the blurred tiles in a two-column grid and "See who likes you"; any tap opens the Gold pitch (the paywall arrives with subscriptions, M5). Gold members see cards (photo, name and age, a super-like badge) that page by 20 on scroll; a card opens the full profile with pass and like. The card leaves the grid at once; a like that matches opens "It's a match"; a failure other than `ALREADY_SWIPED` / `NOT_FOUND` shows a message and refetches. |

## Error codes

| Code | Rule |
|---|---|
| `NOT_FOUND` | any match id that is ended, foreign or blocked (P3.4) |
| `ENTITLEMENT_REQUIRED` | MAT-28 identities for non-Gold |
| `EXTEND_NOT_ALLOWED` | MAT-64 |
